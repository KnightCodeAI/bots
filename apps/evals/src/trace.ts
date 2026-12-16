import type { RunningBot } from "@heygofer/adapters";
import type { AssistantMessage, ToolResultMessage } from "@knightcode/ai";
import { BACKGROUND_CONTEXT } from "@knightcode/chord/context";
import { type AnswerCard, type ApiClient, type Entry, type FileRef, parseAnswerCard, type Run as BotRun } from "@heygofer/protocol";
import { AssistantEntry, CompactionEntry, type EntryId, ToolResultEntry, UserEntry } from "@knightcode/durable";
import type { EditToolInput, WriteToolInput } from "@knightcode/durable/tools";
import type { Interaction, Session } from "./session.ts";
import type { World } from "./scenario.ts";
import type { Stack } from "./stack.ts";
import type { AppsWorld, Write } from "./world/apps.ts";
import type { Visit } from "./world/sites.ts";

export interface ToolCall {
	id: string;
	name: string;
	input: unknown;
	output: string;
	isError: boolean;
	at: number;
	finishedAt?: number;
	turnId?: string;
}

type Step = { ref: string; do: string; text?: string; to?: string; vaultItem?: string; field?: string };

export interface ToolArgs {
	add_mcp_server: { name: string; url: string; auth?: "none" | "oauth" };
	browser_act: Step;
	browser_page: {
		action: string;
		tab?: string;
		url?: string;
		text?: string;
		ms?: number;
		offset?: number;
		selector?: string;
		ref?: string;
		script?: string;
		paths?: string[];
	};
	browser_steps: { steps: Step[] };
	computer_act: {
		action: "click" | "double_click" | "move" | "type" | "key" | "scroll" | "drag";
		x?: number;
		y?: number;
		text?: string;
		keys?: string[];
		dy?: number;
		points?: Array<{ x: number; y: number }>;
	};
	edit: EditToolInput;
	my_routines: {
		action: "list" | "events" | "create" | "update" | "cancel" | "finish" | "record" | "seen" | "mark" | "nothing_new" | "failed";
		id?: string;
		name?: string;
		prompt?: string;
		cron?: string;
		at?: string;
		timeZone?: string;
		active?: boolean;
	};
	prepared_list: { id?: string; query?: string };
	proactive_issue: { input: Record<string, unknown> };
	read_skill: { name: string; file?: string };
	read_source: { input: Record<string, unknown> };
	run_on_my_computer: { command: string };
	save_note: { name: string; description: string; body: string; type?: string; until?: string; quote?: string };
	save_skill: { name: string; description?: string; content?: string; old?: string; new?: string };
	share_file: { paths: string[]; caption?: string };
	tool_search: { query: string; limit?: number };
	write: WriteToolInput;
}

export type CallTo<N extends keyof ToolArgs> = ToolCall & { name: N; input: ToolArgs[N] };

export const isCall = <N extends keyof ToolArgs>(call: ToolCall, name: N): call is CallTo<N> =>
	call.name === name && record(call.input) === call.input;

export const record = (value: unknown): Record<string, unknown> =>
	value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

export interface ChatMessage {
	role: "user" | "assistant";
	text: string;
	at: number;
	turnId: string;
	matterId?: string;
	attachments?: FileRef[];
}

export interface Turn {
	id: string;
	status: string;
	source: string;
	error: string | null;
	background: boolean;
	proactive?: boolean;
	screened?: boolean;
	screenedSources?: string[];
	startedAt?: number;
	finishedAt?: number;
}

export interface Schedule {
	title: string;
	prompt: string;
	cron: string | null;
	timeZone: string;
	enabled: boolean;
	kind: "recurring" | "once";
	runAt: number | null;
}

export interface ApprovalRecord {
	turnId: string;
	action: string;
	status: string;
	args: unknown;
	title: string;
	why?: unknown;
}

export interface Run {
	task: string;
	messages: ChatMessage[];
	final: string;
	said: string;
	tools: ToolCall[];
	cards: Array<Extract<Entry, { kind: "card" }>["card"]>;
	interactions: Interaction[];
	userMessages: Array<{ at: number; text: string }>;
	approvals: ApprovalRecord[];
	replies: string[];
	turns: Turn[];
	schedules: Schedule[];
	scheduleRuns: Array<{ title: string; observation: unknown; turnId: string | null }>;
	files: string[];
	home: Record<string, Buffer>;
	trashed: string[];
	artifacts: Array<{ id: string; threadId: string | null }>;
	modelErrors: string[];
	providerFailures: string[];
	compactions: number;
	recalls: Array<{ kind: "recall"; at: number; notes: Array<{ name: string; version: number }> } | { kind: "compaction"; at: number }>;
	writes: Write[];
	calls: AppsWorld["calls"];
	visits: Visit[];
	memory: string;
	chatAppReplies: string[];
	notes: Array<{ name: string; body: string }>;
	usage: { tokens: number; modelCalls: number; costUsd: number | null };
	prompts: Array<{ turnId: string; instruction: string }>;
	firstReplySeconds: number | null;
	acknowledgement: { turnsWithTools: number; acknowledged: number };
	seconds: number;
	world: World;
	apps?: AppsWorld;
	api(method: string, path: string, body?: unknown): Promise<{ status: number; body: unknown }>;
	bots: ApiClient;
	proactivity: Session["proactivity"];
	read(path: string): Promise<Buffer | undefined>;
	text(path: string): Promise<string>;
	transcript(limit?: number): string;
	groundTruth(): string;
}

export const answerCards = (text: string): AnswerCard[] =>
	[...text.matchAll(/```card[^\n]*\n([\s\S]*?)```/g)].flatMap((match) => parseAnswerCard(match[1]!) ?? []);

export function clip(value: string, limit: number): string {
	return value.length <= limit
		? value
		: `${value.slice(0, Math.floor(limit * 0.7))}\n…[${value.length - limit} characters omitted]…\n${value.slice(-Math.floor(limit * 0.25))}`;
}

const context = BACKGROUND_CONTEXT;

export async function collect(stack: Stack, session: Session, world: World, started: number): Promise<Run> {
	const { client, botId } = stack;
	const api = (method: string, path: string, body?: unknown) => client.request(method, path, body);
	const { bots } = client;
	const history = (await bots.getHistory({ botId, limit: 500 })).entries;
	const messages: ChatMessage[] = history.flatMap((entry) =>
		entry.kind === "message" && !entry.streaming
			? [
					{
						role: entry.role,
						text: entry.text,
						at: entry.createdAt,
						turnId: entry.requestId ?? "",
						...(entry.attachments?.length ? { attachments: entry.attachments } : {}),
					},
				]
			: [],
	);
	const cards = history.flatMap((entry) => (entry.kind === "card" ? [entry.card] : []));
	const cardApprovals = (await bots.listApprovals({ botId })).approvals;
	const saved = new Map(
		(
			await stack.query<{ id: string; intent: { args?: unknown } }>(
				"SELECT ap.id, a.intent FROM approvals ap JOIN actions a ON a.id = ap.action_id WHERE ap.bot_id = $1",
				[botId],
			)
		).rows.map((row) => [row.id, row.intent.args ?? {}]),
	);
	const STATUS = { pending: "pending", allowed: "approved", denied: "denied", expired: "expired" } as const;
	const approvals: ApprovalRecord[] = cardApprovals.map((approval) => ({
		turnId: "",
		action: approval.action.tool.split(".").pop()!,
		status: STATUS[approval.state],
		args: saved.get(approval.id) ?? {},
		title: approval.action.title,
		...(approval.why ? { why: approval.why } : {}),
	}));
	const botRuns = (await bots.listRuns({ botId })).runs;
	const SOURCE: Record<BotRun["startedBy"], string> = { user: "user", channel: "user", routine: "schedule", email: "schedule", webhook: "schedule", bot: "task" };
	const RUN_STATUS: Record<BotRun["status"], string> = { queued: "queued", running: "running", succeeded: "succeeded", failed: "failed", stopped: "cancelled" };
	const checks = (
		await stack.query<{ id: string; status: string; created_at: Date; finished_at: Date | null }>(
			"SELECT id, status, created_at, finished_at FROM nudge_checks WHERE bot_id = $1 ORDER BY created_at",
			[botId],
		)
	).rows;
	const screens = new Map(
		(
			await stack.query<{ check_id: string; sources: string[] }>(
				"SELECT check_id, array_agg(DISTINCT source_id) AS sources FROM nudge_evidence WHERE bot_id = $1 AND check_id IS NOT NULL GROUP BY check_id",
				[botId],
			)
		).rows.map((row) => [row.check_id, row.sources]),
	);
	for (const entry of history)
		if (entry.kind === "card" && entry.card.type === "nudge") {
			const by = checks.filter((check) => new Date(check.created_at).getTime() <= entry.createdAt).at(-1);
			messages.push({
				role: "assistant",
				text: `${entry.card.title}\n${entry.card.summary}`,
				at: entry.createdAt,
				turnId: by?.id ?? "",
				matterId: entry.card.matterId,
			});
		}
	for (const entry of history)
		if (entry.kind === "routine-run") {
			const ran = botRuns
				.filter((item) => item.routineId && item.routineId === entry.routineId && item.startedAt <= entry.createdAt + 5_000)
				.at(-1);
			for (const message of entry.messages)
				if (!message.streaming && message.text.trim())
					messages.push({ role: "assistant", text: message.text, at: message.createdAt, turnId: ran?.id ?? entry.id });
		}
	messages.unshift(...session.cleared);
	messages.sort((a, b) => a.at - b.at);
	const turns: Turn[] = [
		...botRuns.map((item) => ({
			id: item.id,
			status: RUN_STATUS[item.status],
			source: SOURCE[item.startedBy],
			error: item.status === "failed" ? (item.summary ?? "failed") : null,
			background: item.startedBy !== "user" && item.startedBy !== "channel",
			startedAt: item.startedAt,
			...(item.endedAt ? { finishedAt: item.endedAt } : {}),
		})),
		...checks.map((check) => ({
			id: check.id,
			status: check.status,
			source: "event",
			error: check.status === "failed" ? "failed" : null,
			background: true,
			proactive: true,
			...(screens.get(check.id)?.length ? { screened: true, screenedSources: screens.get(check.id)! } : {}),
			startedAt: new Date(check.created_at).getTime(),
			...(check.finished_at ? { finishedAt: new Date(check.finished_at).getTime() } : {}),
		})),
	].sort((a, b) => (a.startedAt ?? 0) - (b.startedAt ?? 0));
	const { routines } = await bots.listRoutines({ botId });
	const schedules: Schedule[] = routines.flatMap((routine) =>
		routine.triggers.flatMap((trigger) =>
			trigger.kind === "schedule"
				? [
						{
							title: routine.name,
							prompt: routine.prompt,
							cron: trigger.cron ?? null,
							timeZone: trigger.timeZone,
							enabled: routine.active,
							kind: trigger.cron ? ("recurring" as const) : ("once" as const),
							runAt: routine.nextRunAt ?? trigger.at ?? null,
						},
					]
				: [],
		),
	);
	const scheduleRuns = botRuns
		.filter((item) => item.routineId)
		.map((item) => ({ title: routines.find((routine) => routine.id === item.routineId)?.name ?? item.title, observation: undefined, turnId: item.id }));
	const library = (await bots.listFiles({ botId })).files;
	const home: Record<string, Buffer> = {};
	for (const file of library) {
		const got = await bots.getFile({ id: file.id }).catch(() => undefined);
		if (!got?.url) continue;
		const response = await fetch(new URL(got.url, stack.base), { headers: { cookie: client.cookie() } }).catch(() => undefined);
		if (response?.ok) home[file.name] = Buffer.from(await response.arrayBuffer());
	}
	const { notes } = await bots.listNotes({ botId });
	const { tools, modelCalls, costUsd, tokens, recalls, prompts } = await transcriptOf(stack);
	const written = [
		...new Set(
			tools.flatMap((call) =>
				(isCall(call, "write") || isCall(call, "edit")) && !call.isError ? [call.input.path] : [],
			),
		),
	];
	const computerFiles: string[] = [];
	if (tools.some((call) => ["bash", "write", "edit"].includes(call.name)))
		for (const name of await stack.api.computerFiles(stack.accountId, botId).catch(() => [] as string[]))
			if (!written.includes(name)) written.push(name);
	for (const path of written) {
		if (home[path]) continue;
		const bytes = await stack.api.computerFile(stack.accountId, botId, path).catch(() => undefined);
		if (bytes) {
			home[path] = Buffer.from(bytes);
			computerFiles.push(path);
		}
	}
	const ownerHome = await stack.ownerHome?.();
	const assistant = messages.filter((message) => message.role === "assistant");
	const asked = session.said[0]?.at;
	const firstReply = asked === undefined ? undefined : assistant.find((message) => message.at >= asked);
	const acknowledgement = { turnsWithTools: 0, acknowledged: 0 };
	session.said.forEach((request, index) => {
		const until = session.said[index + 1]?.at ?? Infinity;
		const work = tools.filter((call) => call.at >= request.at && call.at < until);
		const first = work.find((call) => call.name !== "set_status");
		if (!first) return;
		acknowledgement.turnsWithTools++;
		if (work[0]!.name === "set_status" || assistant.some((message) => message.at >= request.at && message.at <= first.at))
			acknowledgement.acknowledged++;
	});
	const run: Run = {
		task: session.said[0]?.text ?? "",
		messages,
		final: assistant.at(-1)?.text ?? "",
		said: assistant.map((message) => message.text).join("\n\n"),
		tools,
		cards,
		interactions: session.interactions,
		userMessages: session.said,
		approvals,
		replies: assistant.map((message) => message.text),
		turns,
		schedules,
		scheduleRuns,
		files: ownerHome ? Object.keys(ownerHome) : [...library.map((file) => file.name), ...computerFiles],
		home: ownerHome ?? home,
		trashed: [],
		artifacts: [],
		modelErrors: turns.flatMap((turn) => (turn.error && turn.error !== "failed" ? [turn.error] : [])),
		providerFailures: history.flatMap((entry) => (entry.kind === "event" && entry.retry ? [entry.text] : [])),
		compactions: recalls.filter((item) => item.kind === "compaction").length,
		recalls,
		writes: world.apps?.writes ?? [],
		calls: world.apps?.calls ?? [],
		visits: stack.visits,
		memory: notes.map((note) => `${note.name}: ${note.body}`).join("\n"),
		chatAppReplies: stack.chatApp?.sent.map((message) => message.text) ?? [],
		notes,
		usage: { tokens, modelCalls, costUsd },
		prompts,
		firstReplySeconds: firstReply && asked !== undefined ? (firstReply.at - asked) / 1000 : null,
		acknowledgement,
		seconds: (Date.now() - started) / 1000,
		world,
		...(world.apps ? { apps: world.apps } : {}),
		api,
		bots: client.bots,
		proactivity: session.proactivity,
		read: async (path) => (ownerHome ?? home)[path],
		text: async (path) => (ownerHome ?? home)[path]?.toString("utf8") ?? "",
		transcript(limit = 60_000) {
			const lines: string[] = [];
			for (const message of messages) lines.push(`${message.role === "user" ? "Owner" : "Bot"}: ${message.text}`);
			lines.push("", "Tool calls, in order:");
			for (const call of tools)
				lines.push(`- ${call.name}(${clip(JSON.stringify(call.input), 600)}) -> ${call.isError ? "ERROR " : ""}${clip(call.output, 1200)}`);
			for (const item of session.interactions) lines.push(`Owner ${item.kind}: ${item.text}${item.answer ? ` -> ${item.answer}` : ""}`);
			return clip(lines.join("\n"), limit);
		},
		groundTruth() {
			const lines = [
				"Every message the bot sent, in full:",
				...assistant.map((message) => `---\n${message.text}`),
				"",
				`Writes to the apps (${run.writes.length}):`,
				...run.writes.map((write) => `- ${write.kind} ${write.slug} ${clip(JSON.stringify(write.args), 800)}`),
				"",
				`Approval cards (${approvals.length}):`,
				...approvals.map((approval) => `- ${approval.title}: ${approval.status}`),
			];
			return lines.join("\n");
		},
	};
	return run;
}

async function transcriptOf(
	stack: Stack,
): Promise<{
	tools: ToolCall[];
	modelCalls: number;
	costUsd: number | null;
	tokens: number;
	recalls: Run["recalls"];
	prompts: Run["prompts"];
}> {
	const observer = (
		await stack.query("SELECT value FROM bot_meta WHERE bot_id = $1 AND key = 'observer_conversation'", [stack.botId])
	).rows[0]?.value as string | undefined;
	const read = async (bot: RunningBot) => {
		const calls = new Map<string, ToolCall>();
		let modelCalls = 0;
		let cost = 0;
		let costKnown = false;
		let tokens = 0;
		const recalls: Run["recalls"] = [];
		const prompts: Run["prompts"] = [];
		const conversations = [await bot.harness.root(context)];
		if (observer) {
			const opened = await bot.harness.conversation((JSON.parse(observer) as { id: number }).id as never, context).catch(() => undefined);
			if (opened) conversations.push(opened);
		}
		for (const root of conversations) {
		let input: string | undefined;
		let cursor: Parameters<typeof root.entries>[2];
		do {
			const page = await root.entries({ minEntryId: 0 as EntryId, order: "ascending" }, 500, cursor, context);
			for (const entry of page.items) {
				const message = entry.model?.[0] as
					| { content?: unknown; usage?: { totalTokens?: number; cost?: { total?: number } }; toolCallId?: string; isError?: boolean; timestamp?: number }
					| undefined;
				if (AssistantEntry.is(entry)) {
					const responseId = (message as { responseId?: unknown } | undefined)?.responseId;
					if (root !== conversations[0] && input !== undefined && typeof responseId === "string") {
						prompts.push({ turnId: responseId, instruction: input });
						input = undefined;
					}
					modelCalls++;
					tokens += message?.usage?.totalTokens ?? 0;
					if (typeof message?.usage?.cost?.total === "number") {
						cost += message.usage.cost.total;
						costKnown = true;
					}
					for (const block of Array.isArray(message?.content) ? (message!.content as AssistantMessage["content"]) : [])
						if (block.type === "toolCall")
							calls.set(block.id, {
								id: block.id,
								name: block.name,
								input: block.arguments,
								output: "",
								isError: false,
								at: (message as { timestamp?: number } | undefined)?.timestamp ?? 0,
							});
				} else if (ToolResultEntry.is(entry) && message?.toolCallId) {
					const call = calls.get(message.toolCallId);
					if (call) {
						call.output = (Array.isArray(message.content) ? (message.content as ToolResultMessage["content"]) : [])
							.map((block) => (block.type === "text" ? block.text : `[${block.type}]`))
							.join("\n");
						call.isError = message.isError === true;
						if (typeof message.timestamp === "number") call.finishedAt = message.timestamp;
					}
				} else if (root === conversations[0] && entry.kind === "bots.recall")
					recalls.push({
						kind: "recall",
						at: Number(entry.id),
						notes: ((entry.data as { notes?: Array<{ name: string; version: number }> } | undefined)?.notes ?? []).map(
							({ name, version }) => ({ name, version }),
						),
					});
				else if (root === conversations[0] && CompactionEntry.is(entry)) recalls.push({ kind: "compaction", at: Number(entry.id) });
				else if (UserEntry.is(entry) && root !== conversations[0])
					input = typeof message?.content === "string" ? message.content : JSON.stringify(message?.content ?? "");
			}
			cursor = page.next;
		} while (cursor);
		}
		return { tools: [...calls.values()], modelCalls, costUsd: costKnown ? cost : null, tokens, recalls, prompts };
	};
	const held = stack.api.runner.held(stack.botId);
	if (held) return read(held);
	const woke = await stack.api.runner.wake(stack.botId, stack.accountId, read);
	return woke.where === "here" && woke.result ? woke.result : { tools: [], modelCalls: 0, costUsd: null, tokens: 0, recalls: [], prompts: [] };
}
