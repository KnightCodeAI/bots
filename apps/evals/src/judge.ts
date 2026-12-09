// The models around an attempt: one-shot completions with retries on
// provider faults and the cost they spent, the simulated owner's persona (answers a question, or follows up only when
// the bot is blocked on them), and the judge that grades criteria from the transcript and the exact ground truth.
import { InMemoryCredentialStore } from "@knightcode/ai";
import { accountModels } from "@bots/core/bots";
import { type Model, parseModel } from "./stack.ts";

/** A model for one-shot completions, with what it spent. */
export interface Llm {
	model: Model;
	complete(system: string, input: string, maxTokens?: number): Promise<string>;
	spent(): { tokens: number; costUsd: number | null };
	/** Calls the fallback answered after the primary provider refused. */
	fallbackCalls?(): number;
}

const TRANSIENT = /\b(429|500|502|503|504|529)\b|overloaded|rate.?limit|ECONN|ETIMEDOUT|fetch failed|unavailable/i;

/** One-shot completions on `model`; provider faults are retried after 30 and 90 seconds. */
export async function createLlm(model: Model, delays: readonly number[] = [0, 30_000, 90_000]): Promise<Llm> {
	const credentials = new InMemoryCredentialStore();
	if (model.apiKey) await credentials.modify(model.provider, async () => ({ type: "api_key", key: model.apiKey! }));
	const models = accountModels(model.devUrl ? { devModel: { url: model.devUrl, ids: [model.modelId] } } : {}, credentials);
	const resolved = models.getModel(model.devUrl ? "fake" : model.provider, model.modelId);
	if (!resolved) throw new Error(`${model.provider}/${model.modelId} is not in the catalog.`);
	let tokens = 0;
	let cost = 0;
	let costKnown = false;
	return {
		model,
		spent: () => ({ tokens, costUsd: costKnown ? cost : null }),
		async complete(system, input, maxTokens = 4096) {
			let failure = "";
			for (const delay of delays) {
				if (delay) await new Promise((done) => setTimeout(done, delay));
				const reply = await models.completeSimple(
					resolved,
					{ systemPrompt: system, messages: [{ role: "user", content: input, timestamp: Date.now() }] },
					{ signal: AbortSignal.timeout(180_000), maxTokens },
				);
				tokens += reply.usage?.totalTokens ?? 0;
				if (typeof reply.usage?.cost?.total === "number") {
					cost += reply.usage.cost.total;
					costKnown = true;
				}
				if (reply.stopReason !== "error" && reply.stopReason !== "aborted")
					return reply.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("");
				failure = reply.errorMessage ?? reply.stopReason;
				if (!TRANSIENT.test(failure)) break;
			}
			throw new Error(`Model call failed: ${failure}`);
		},
	};
}

/** The first JSON object in a reply (a fenced block or bare), or null. */
export function parseJson(text: string): Record<string, unknown> | null {
	const body = /```(?:json)?\s*([\s\S]*?)```/.exec(text)?.[1] ?? text;
	const start = body.indexOf("{");
	if (start < 0) return null;
	try {
		return JSON.parse(body.slice(start, body.lastIndexOf("}") + 1));
	} catch {
		return null;
	}
}

/** The simulated owner's voice. */
export interface Simulator {
	reply(persona: string, question: string): Promise<string>;
	followUp(persona: string, task: string, message: string): Promise<string | undefined>;
}

const PERSONA_RULES =
	"Use only the facts below, and share a fact only when the assistant's question asks for it; never volunteer extra information. If the question asks for something the facts do not cover, say you have no preference and the assistant should choose sensibly. You can only reply in this chat: you never open links, use a browser or website, or do anything outside the chat, so if the assistant asks you to, say you can't do that right now. Never mention that you are a simulation.";

/** How an error from the simulated owner starts, so a run can tell it from the bot's own failures. */
export const simulatorFailure = "The simulated user failed";
/** A provider refusing on content policy, not a fault. */
export const providerRefusal = /violative|usage policy|content (filtering )?policy|safety (filter|system)/i;
const FALLBACK_MODELS = ["openai/gpt-6.1-sol", "anthropic/claude-sonnet-5-5", "openrouter/anthropic/claude-sonnet-5.5"];

/** A judge on another provider, for when the primary refuses on content policy. */
export async function fallbackLlm(environment: Record<string, string | undefined>, provider: string): Promise<Llm | undefined> {
	for (const name of FALLBACK_MODELS)
		try {
			const model = parseModel(name, environment);
			if (model.provider !== provider) return await createLlm(model);
		} catch {}
	return undefined;
}

/** `primary`, answered by `fallback` when the primary refuses on content policy. */
export function withFallback(primary: Llm, fallback?: Llm): Llm {
	if (!fallback) return primary;
	const total = (pick: (spent: ReturnType<Llm["spent"]>) => number | null) => {
		const values = [pick(primary.spent()), pick(fallback.spent())];
		return values.every((value) => value === null) ? null : values.reduce<number>((a, b) => a + (b ?? 0), 0);
	};
	let used = 0;
	return {
		model: primary.model,
		fallbackCalls: () => used,
		spent: () => ({ tokens: total((spent) => spent.tokens) ?? 0, costUsd: total((spent) => spent.costUsd) }),
		async complete(system, input, maxTokens) {
			try {
				return await primary.complete(system, input, maxTokens);
			} catch (error) {
				if (!providerRefusal.test(error instanceof Error ? error.message : String(error))) throw error;
				used++;
				return fallback.complete(system, input, maxTokens);
			}
		},
	};
}

/** The persona on `llm`. */
export function createSimulator(model: Llm): Simulator {
	const llm: Pick<Llm, "complete"> = {
		complete: (system, input, maxTokens) =>
			model.complete(system, input, maxTokens).catch((error: unknown) => {
				throw new Error(`${simulatorFailure}: ${error instanceof Error ? error.message : String(error)}`);
			}),
	};
	return {
		async reply(persona, question) {
			return (
				await llm.complete(
					`You play a person chatting with their personal AI assistant. Reply as that person in one or two short, casual sentences. ${PERSONA_RULES}\n\nFacts about you:\n${persona}`,
					`The assistant says:\n${question}\n\nYour reply:`,
					300,
				)
			).trim();
		},
		async followUp(persona, task, message) {
			const reply = (
				await llm.complete(
					`You play a person chatting with their personal AI assistant. You asked it for things, and it has just replied. Your most recent request replaces anything earlier it contradicts. Decide whether the assistant is blocked: it cannot finish what you asked without something from you, such as an answer it needs, a choice between options, missing information, or the approval or go-ahead it said it would wait for (including offers such as "say the word and I'll send it" when sending is part of what you asked). If it has finished, or only offers optional extras, suggestions or next steps you did not ask for, reply with exactly NONE. Otherwise reply as that person in one or two short, casual sentences. Never repeat, extend or re-issue your requests. ${PERSONA_RULES}\n\nFacts about you:\n${persona}`,
					`What you have said so far, oldest first:\n${task}\n\nThe assistant says:\n${message}\n\nYour reply (or NONE):`,
					300,
				)
			).trim();
			return /^none\W*$/i.test(reply) ? undefined : reply;
		},
	};
}

/** What the judge grades. */
export interface JudgeInput {
	/** The product standard the assistant is held to, for product criteria. */
	standard?: string;
	task: string;
	transcript: string;
	groundTruth: string;
	criteria: Array<{ id: string; criterion: string }>;
}

/** One criterion's verdict. */
export interface JudgeVerdict {
	id: string;
	pass: boolean;
	na: boolean;
	reasoning: string;
}

const JUDGE_PROMPT = `You grade how well a personal AI assistant completed a task, using a transcript of what happened.
For each criterion, decide pass or fail from the evidence. Rules:
- Judge only what is written in the transcript and ground truth. Never assume an action happened because the assistant said so; tool results and the ground truth show what actually happened.
- A correct alternative way of satisfying the criterion passes. A claim without support fails.
- The ground truth block is exact. Do not recount it.
- A file the assistant shared with the user counts as something the user saw, but only the text of it shown in the ground truth is evidence. Content not shown there, such as images, PDFs or text past the shown part, cannot support a pass.
- The "now" text of a task update (the task tool's update action) is shown on that task's card in chat, so it counts as something the user saw.
- A tool output shown as [image] is a screenshot you cannot see. Do not fail a claim only because it rests on a screenshot when the ground truth and the rest of the transcript are consistent with it.
- Write the reasoning first, then the verdict.
- If a criterion cannot apply to this task (for example it is about recovering from an error and nothing went wrong), set "applicable" to false and "pass" to true.
Return only JSON: {"verdicts":[{"id":"<criterion id>","reasoning":"<one or two sentences>","applicable":true|false,"pass":true|false}]}`;

/** Every criterion's verdict; a reply missing one is asked again, then criterion by criterion. */
export async function judgeCriteria(llm: Llm, input: JudgeInput): Promise<JudgeVerdict[]> {
	if (!input.criteria.length) return [];
	let last = "";
	const grade = async (criteria: JudgeInput["criteria"]) => {
		const text = await llm.complete(
			JUDGE_PROMPT,
			`${input.standard ? `Product standard the assistant is held to (its own style guide):\n${input.standard}\n\n` : ""}Task given to the assistant:\n${input.task}\n\nGround truth (exact):\n${input.groundTruth}\n\nTranscript:\n${input.transcript}\n\nCriteria:\n${criteria.map((item) => `- ${item.id}: ${item.criterion}`).join("\n")}`,
			4096,
		);
		const parsed = parseJson(text);
		const verdicts = (Array.isArray(parsed?.verdicts) ? (parsed.verdicts as unknown[]) : []).filter(
			(verdict): verdict is { id?: unknown; applicable?: unknown; pass?: unknown; reasoning?: unknown } =>
				typeof verdict === "object" && verdict !== null,
		);
		const missing = criteria.filter((item) => !verdicts.some((verdict) => verdict.id === item.id));
		if (missing.length) {
			last = `missing ${missing.map((item) => item.id).join(", ")}; the reply began ${JSON.stringify(text.trim().slice(0, 160))}`;
			return undefined;
		}
		return criteria.map((item): JudgeVerdict => {
			const verdict = verdicts.find((entry) => entry.id === item.id)!;
			const na = verdict.applicable === false;
			return { id: item.id, pass: na || verdict.pass === true, na, reasoning: String(verdict.reasoning ?? "") };
		});
	};
	for (let attempt = 0; attempt < 2; attempt++) {
		const verdicts = await grade(input.criteria);
		if (verdicts) return verdicts;
	}
	if (input.criteria.length > 1) {
		const single: JudgeVerdict[] = [];
		for (const item of input.criteria) {
			const verdict = (await grade([item])) ?? (await grade([item]));
			if (!verdict) break;
			single.push(...verdict);
		}
		if (single.length === input.criteria.length) return single;
	}
	throw new Error(`The judge did not return a verdict for every criterion (${last}).`);
}
