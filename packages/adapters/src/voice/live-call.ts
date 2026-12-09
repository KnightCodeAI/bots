export const LIVE_MODEL = "gpt-live-1";
export const DEFAULT_LIVE_VOICE = "marin";
export const MAX_SDP_BYTES = 64 * 1024;
export const LIVE_NEEDS_KEY = "Live calls use your own OpenAI key. Add it in Settings, AI providers.";

export const LIVE_DATA_CHANNEL = {
	allowed_client_events: ["session.close"],
	allowed_server_events: [
		{ type: "session.started" },
		{ type: "session.input_transcript.delta" },
		{ type: "session.output_transcript.delta" },
		{ type: "session.closed" },
		{ type: "error" },
		{ type: "info" },
	],
};

export const liveSessionsUrl = (apiBase: string) => `${apiBase}/live/sessions`;
export const liveAttachUrl = (apiBase: string, sessionId: string) =>
	`${apiBase.replace(/^http/, "ws")}/live/sessions/${encodeURIComponent(sessionId)}/attach`;

const HISTORY_MESSAGES = 8;
const HISTORY_MESSAGE_CHARS = 600;
const HISTORY_TOTAL_CHARS = 6_000;
const CREATE_TIMEOUT_MS = 20_000;
export const APPEND_MAX_CHARS = 4_000;

export interface LiveBot {
	name: string;
	purpose?: string;
}

export interface LiveHistoryMessage {
	role: "user" | "assistant";
	text: string;
}

export class LiveSessionError extends Error {
	readonly status: number;
	constructor(message: string, status: number) {
		super(message);
		this.status = status;
	}
}

const oneLine = (value: string) => value.replace(/\s+/g, " ").trim();

export function liveInstructions(bot: LiveBot): string {
	const name = oneLine(bot.name) || "the bot";
	const purpose = oneLine(bot.purpose ?? "").slice(0, 400);
	return [
		`You are ${name}, an AI agent in KnightCode Bots.${purpose ? ` ${purpose}` : ""}`,
		`To the user you are one assistant, ${name}, and you speak in the first person. Your work, looking things up, using your tools, files and memory, researching, deciding, and answering anything that needs facts this conversation does not hold, happens when you delegate. Delegating is how you think and act; it is not someone else.`,
		'Never mention a backend, delegation, a voice layer, or another system or model doing the work, and never say you are only a voice. Say "I" about the work.',
		"Never ask the user whether you may look something up or check something. When it needs checking, delegate at once and say briefly that you are checking.",
		"Speak warmly and naturally, at an unhurried pace. Keep replies short: one or two sentences unless the user asks for more. Speak the language the user speaks.",
		"",
		"Backchannel policy: Use light backchannels. Acknowledge naturally without competing with the user.",
		"Interruption policy: Stop speaking when the user interrupts. Listen to what they say.",
		"Delegation policy:",
		"Backend tools:",
		`- ${name}: your own files, tools, memory, settings and this conversation's history. It researches, writes, changes things, and answers questions, including questions about yourself.`,
		"Delegate to the backend when:",
		"- The user asks a question, asks for work, or gives an instruction.",
		"- The user answers a question you asked.",
		"- A correction or a new detail changes work already requested.",
		"- The user clearly asks you to hang up or end the call. Never end or offer to end the call on your own.",
		"Do not delegate to the backend when:",
		"- You can answer from this conversation or from a result that is still current.",
		"- The user only greets you, thanks you, or asks you to repeat something you already said.",
		"- The user only asks whether you are still working.",
		"- You cannot tell what they are asking for without a brief clarification.",
		"Delegate before giving an answer that depends on backend work.",
		"Do not guess the result while waiting. You may say briefly that you are on it, then wait for the update.",
		"Never say that an action happened until the result reports it.",
		"When something needs the user's approval, say it waits for them in the chat; never approve it yourself.",
	].join("\n");
}

const HANG_UP_LEAD =
	/^(?:(?:um+|uh+|er+|so|well|ok|okay|alright|all right|great|thanks|thank you|bye|goodbye|that's all|that is all)(?:[\s,.!?-]+|$))+/i;
const HANG_UP =
	/^(?:(?:please|you can|you may|go ahead and|can you|could you|would you|will you|let's|let us)[\s,]+)*(?:hang\s+up(?:\s+(?:the|this)\s+(?:call|phone))?|end\s+(?:(?:the|this|our)\s+)?call)(?:[\s,.!]+(?:now|please|thanks|thank you|bye|goodbye))*[\s.!?]*$/i;

export function spokenHangUp(text: string): boolean {
	return HANG_UP.test(text.trim().replace(/[‘’]/g, "'").replace(HANG_UP_LEAD, ""));
}

export function liveInitialInput(history: LiveHistoryMessage[]) {
	const picked: LiveHistoryMessage[] = [];
	let total = 0;
	for (const message of [...history].reverse()) {
		if (picked.length >= HISTORY_MESSAGES) break;
		const text = message.text.replace(/\s+/g, " ").trim().slice(0, HISTORY_MESSAGE_CHARS);
		if (!text) continue;
		if (total + text.length > HISTORY_TOTAL_CHARS) break;
		total += text.length;
		picked.unshift({ role: message.role, text });
	}
	return picked.map((message) =>
		message.role === "user"
			? {
					type: "message" as const,
					role: "user" as const,
					content: [{ type: "input_text" as const, text: message.text }],
				}
			: {
					type: "message" as const,
					role: "assistant" as const,
					content: [{ type: "output_text" as const, text: message.text }],
				},
	);
}

export function liveVoice(voice: string | undefined): string {
	const name = voice?.trim().toLowerCase() ?? "";
	return /^[a-z]{2,40}$/.test(name) ? name : DEFAULT_LIVE_VOICE;
}

export interface CreateLiveSessionInput {
	key: string;
	sdp: string;
	bot: LiveBot;
	history: LiveHistoryMessage[];
	voice?: string;
	apiBase: string;
	fetchImpl?: typeof fetch;
	timeoutMs?: number;
}

export async function createLiveSession(input: CreateLiveSessionInput): Promise<{ sessionId: string; sdp: string }> {
	const key = input.key.trim();
	if (!key) throw new LiveSessionError(LIVE_NEEDS_KEY, 409);
	if (!input.sdp.trim() || new TextEncoder().encode(input.sdp).length > MAX_SDP_BYTES)
		throw new LiveSessionError("The call could not start: the connection offer was invalid.", 400);
	const initial = liveInitialInput(input.history);
	const body = {
		session: {
			model: LIVE_MODEL,
			instructions: liveInstructions(input.bot),
			delegation: { type: "client" },
			audio: { output: { voice: liveVoice(input.voice) } },
			client: { data_channel: LIVE_DATA_CHANNEL },
			...(initial.length ? { input: initial } : {}),
		},
		transport: { type: "webrtc", sdp: input.sdp },
	};
	let response: Response;
	try {
		response = await (input.fetchImpl ?? fetch)(liveSessionsUrl(input.apiBase), {
			method: "POST",
			headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
			body: JSON.stringify(body),
			signal: AbortSignal.timeout(input.timeoutMs ?? CREATE_TIMEOUT_MS),
		});
	} catch (error) {
		const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
		throw new LiveSessionError(
			timedOut
				? "OpenAI did not answer in time. Try the call again."
				: "Could not reach OpenAI. Try again in a moment.",
			502,
		);
	}
	if (!response.ok) {
		const failure = (await response.json().catch(() => null)) as { error?: { param?: unknown } } | null;
		const param = typeof failure?.error?.param === "string" ? failure.error.param : undefined;
		throw new LiveSessionError(liveErrorMessage(response.status, param), response.status === 429 ? 429 : 502);
	}
	const payload = (await response.json().catch(() => null)) as {
		session?: { id?: unknown };
		transport?: { sdp?: unknown };
	} | null;
	const sessionId = payload?.session?.id;
	const sdp = payload?.transport?.sdp;
	if (typeof sessionId !== "string" || typeof sdp !== "string" || !sdp.trim())
		throw new LiveSessionError("OpenAI returned an unexpected answer. Try the call again.", 502);
	return { sessionId, sdp };
}

export function liveErrorMessage(status: number, param?: string): string {
	if (status === 400)
		return param && /voice/i.test(param)
			? "OpenAI rejected the voice for this call. Choose another voice."
			: `OpenAI rejected the call settings (HTTP 400${param ? `, ${param.replace(/[^\w.]/g, "").slice(0, 60)}` : ""}).`;
	if (status === 401) return "OpenAI rejected the API key. Check your OpenAI key in Settings, AI providers.";
	if (status === 403)
		return "This OpenAI project has no access to live calls. Check the project's model access and billing.";
	if (status === 404) return "Live calls are not available for this OpenAI project.";
	if (status === 429) return "OpenAI is limiting live sessions right now (rate limit or quota). Try again in a moment.";
	if (status >= 500) return "OpenAI had a problem starting the call. Try again in a moment.";
	return `OpenAI could not start the call (HTTP ${status}).`;
}
