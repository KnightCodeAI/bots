// The live calls this process holds, one per account. Each keeps a sideband to its session (a WebSocket with the
// owner's key, which the browser never has): what the owner says is gathered from the transcript, and when the voice
// delegates, those words go to the bot as the owner's message. The bot's answer goes back for the voice to say. A
// spoken "hang up" ends the call after a goodbye; a long silence or the time limit ends it too. Nothing said on a call
// is logged.
import { toUtterances } from "@knightcode/bots-core/voice";
import {
	APPEND_MAX_CHARS,
	createLiveSession,
	LIVE_NEEDS_KEY,
	type LiveBot,
	type LiveHistoryMessage,
	liveAttachUrl,
	LiveSessionError,
	spokenHangUp,
} from "./live-call.ts";

/** How long a delegation waits for the last words to land in the transcript. */
export const DELEGATION_SETTLE_MS = 700;
/** Time for the voice to say goodbye before a call the person asked to end is closed. */
export const GOODBYE_MS = 4_000;
export const IDLE_END_MS = 10 * 60_000;
export const CALL_MAX_MS = 30 * 60_000;
const IDLE_CHECK_MS = 15_000;
const SOCKET_OPEN = 1;

export const LIVE_COPY = {
	working: "Tell the user briefly that you are on it, then wait for the result.",
	notHeard: "You did not catch that. Ask the user to say it again.",
	goodbye: "Say a short, warm goodbye. The call ends in a moment.",
	waiting:
		"The work needs the user's answer in the chat (an approval or a question). Tell them it is waiting for them there.",
	failed: (detail: string) => `The request could not be sent${detail ? `: ${detail}` : ""}. Tell the user, briefly.`,
};

export interface LiveSocket {
	readonly readyState: number;
	onopen: ((event: unknown) => void) | null;
	onmessage: ((event: { data: unknown }) => void) | null;
	onclose: ((event: unknown) => void) | null;
	onerror: ((event: unknown) => void) | null;
	send(data: string): void;
	close(code?: number, reason?: string): void;
}

export interface LiveCallsDeps {
	/** The owner's OpenAI key, or undefined. */
	key(accountId: string): Promise<string | undefined>;
	/** The bot as the voice introduces it, and the chat's last messages. */
	bot(accountId: string, botId: string): Promise<{ bot: LiveBot; history: LiveHistoryMessage[] } | undefined>;
	/** Sends the owner's words to the bot and gives its answer, or undefined when its work waits on the owner. */
	ask(accountId: string, botId: string, text: string): Promise<string | undefined>;
	/** https://api.openai.com/v1, or a stand-in in tests. */
	apiBase: string;
	openSocket?(url: string, key: string): LiveSocket;
	fetchImpl?: typeof fetch;
	now?(): number;
}

export type LiveCallState = { callId: string; botId: string; status: "connecting" | "live" | "ended" };

interface Call {
	state: LiveCallState;
	accountId: string;
	socket: LiveSocket | null;
	heard: string;
	/** The voice spoke since the owner's last words: what they say next is a new turn, not more of `heard`. */
	turnOver: boolean;
	activeDelegation: string | null;
	goodbye: boolean;
	startedAt: number;
	lastActivityAt: number;
	timers: Set<ReturnType<typeof setTimeout>>;
	counter: number;
}

export class LiveCallBusy extends Error {
	constructor() {
		super("A live call is already going. Hang up there first.");
	}
}

// Node's and Bun's WebSocket take headers in their second argument.
const openWithKey = (url: string, key: string) =>
	new WebSocket(url, { headers: { authorization: `Bearer ${key}` } } as unknown as string[]) as unknown as LiveSocket;

export class LiveCalls {
	readonly #deps: LiveCallsDeps;
	readonly #calls = new Map<string, Call>();
	/** Accounts whose call is being set up, so a second start at the same time is refused, not made beside it. */
	readonly #starting = new Set<string>();

	constructor(deps: LiveCallsDeps) {
		this.#deps = deps;
	}

	#now() {
		return this.#deps.now?.() ?? Date.now();
	}

	/** The account's call, if this process holds one. */
	current(accountId: string): LiveCallState | undefined {
		const call = this.#calls.get(accountId);
		return call ? { ...call.state } : undefined;
	}

	/** Starts a call with `botId` from the browser's SDP offer: the session's SDP answer, for the browser. */
	async start(input: { accountId: string; botId: string; sdp: string; voice?: string }): Promise<{
		call: LiveCallState;
		sdp: string;
	}> {
		const held = this.#calls.get(input.accountId);
		if ((held && held.state.status !== "ended") || this.#starting.has(input.accountId)) throw new LiveCallBusy();
		this.#starting.add(input.accountId);
		try {
			return await this.#open(input);
		} finally {
			this.#starting.delete(input.accountId);
		}
	}

	async #open(input: { accountId: string; botId: string; sdp: string; voice?: string }): Promise<{
		call: LiveCallState;
		sdp: string;
	}> {
		const key = await this.#deps.key(input.accountId);
		if (!key) throw new LiveSessionError(LIVE_NEEDS_KEY, 409);
		const about = await this.#deps.bot(input.accountId, input.botId);
		if (!about) throw new LiveSessionError("There is no such bot.", 404);
		const session = await createLiveSession({
			key,
			sdp: input.sdp,
			bot: about.bot,
			history: about.history,
			apiBase: this.#deps.apiBase,
			...(input.voice ? { voice: input.voice } : {}),
			...(this.#deps.fetchImpl ? { fetchImpl: this.#deps.fetchImpl } : {}),
		});
		const call: Call = {
			state: { callId: `call_${crypto.randomUUID()}`, botId: input.botId, status: "connecting" },
			accountId: input.accountId,
			socket: null,
			heard: "",
			turnOver: false,
			activeDelegation: null,
			goodbye: false,
			startedAt: this.#now(),
			lastActivityAt: this.#now(),
			timers: new Set(),
			counter: 0,
		};
		this.#calls.set(input.accountId, call);
		const socket = (this.#deps.openSocket ?? openWithKey)(liveAttachUrl(this.#deps.apiBase, session.sessionId), key);
		call.socket = socket;
		socket.onmessage = (event) => this.#onSideband(call, event.data);
		socket.onclose = () => this.#finish(call);
		socket.onerror = () => undefined;
		this.#every(call, () => this.#checkIdle(call), IDLE_CHECK_MS);
		return { call: { ...call.state }, sdp: session.sdp };
	}

	/** Ends the account's call `callId`. */
	end(accountId: string, callId: string): LiveCallState | undefined {
		const call = this.#calls.get(accountId);
		if (!call || call.state.callId !== callId) return undefined;
		this.#hangUp(call);
		return { ...call.state };
	}

	#onSideband(call: Call, raw: unknown): void {
		const text =
			typeof raw === "string"
				? raw
				: raw instanceof ArrayBuffer
					? new TextDecoder().decode(raw)
					: raw instanceof Uint8Array
						? new TextDecoder().decode(raw)
						: "";
		// The sideband mirrors the audio; skip it without parsing it.
		if (!text || text.includes('"session.input_audio.append"') || text.includes('"session.output_audio.delta"')) return;
		let event: Record<string, unknown>;
		try {
			event = JSON.parse(text) as Record<string, unknown>;
		} catch {
			return;
		}
		if (call.state.status === "ended") return;
		switch (event.type) {
			case "session.started":
				call.state.status = "live";
				return;
			case "session.input_transcript.delta":
				// Words after the voice answered start a new turn: one the voice answered itself is not carried into it.
				if (call.turnOver) {
					call.heard = "";
					call.turnOver = false;
				}
				call.heard += String(event.delta ?? "");
				call.lastActivityAt = this.#now();
				return;
			case "session.output_transcript.delta":
				if (call.heard) call.turnOver = true;
				call.lastActivityAt = this.#now();
				return;
			case "session.delegation.created": {
				const delegation = event.delegation as { id?: unknown; target?: unknown } | undefined;
				if (delegation?.target !== "client" || typeof delegation.id !== "string") return;
				const id = delegation.id;
				call.lastActivityAt = this.#now();
				this.#later(call, () => void this.#delegate(call, id), DELEGATION_SETTLE_MS);
				return;
			}
			case "session.closed":
				this.#finish(call);
				return;
			default:
				return;
		}
	}

	async #delegate(call: Call, id: string): Promise<void> {
		if (call.state.status === "ended" || call.goodbye) return;
		const said = call.heard.replace(/\s+/g, " ").trim();
		call.heard = "";
		call.turnOver = false;
		if (said && spokenHangUp(said)) {
			call.goodbye = true;
			this.#append(call, "instructions", LIVE_COPY.goodbye, id);
			this.#later(call, () => this.#hangUp(call), GOODBYE_MS);
			return;
		}
		if (!said) {
			this.#append(call, "instructions", LIVE_COPY.notHeard, id);
			return;
		}
		call.activeDelegation = id;
		this.#append(call, "thinking", LIVE_COPY.working, id);
		let answer: string | undefined;
		try {
			answer = await this.#deps.ask(call.accountId, call.state.botId, said);
		} catch (error) {
			if (!this.#ended(call))
				this.#append(
					call,
					"commentary",
					LIVE_COPY.failed(error instanceof Error ? error.message.trim().slice(0, 200) : ""),
					id,
				);
			return;
		}
		if (this.#ended(call) || call.goodbye) return;
		call.lastActivityAt = this.#now();
		if (answer === undefined) {
			this.#append(call, "instructions", LIVE_COPY.waiting, id);
			return;
		}
		const chunks = toUtterances(answer);
		for (const chunk of chunks.length ? chunks : [answer]) this.#append(call, "commentary", chunk, id);
	}

	/** Read again after an await: the call may have ended meanwhile. */
	#ended(call: Call): boolean {
		return call.state.status === "ended";
	}

	#append(call: Call, kind: "instructions" | "thinking" | "commentary", content: string, delegationId: string | null) {
		return this.#command(call, {
			type: `session.${kind}.append`,
			delegation_id: delegationId,
			content: content.slice(0, APPEND_MAX_CHARS),
		});
	}

	#command(call: Call, event: Record<string, unknown>): boolean {
		const socket = call.socket;
		if (!socket || socket.readyState !== SOCKET_OPEN || call.state.status === "ended") return false;
		try {
			socket.send(JSON.stringify({ ...event, event_id: `kc_${++call.counter}` }));
			return true;
		} catch {
			return false;
		}
	}

	#checkIdle(call: Call): void {
		const now = this.#now();
		if (now - call.lastActivityAt > IDLE_END_MS || now - call.startedAt > CALL_MAX_MS) this.#hangUp(call);
	}

	#hangUp(call: Call): void {
		if (call.state.status === "ended") return;
		this.#command(call, { type: "session.close" });
		// The session answers with session.closed; a socket that never does is closed here.
		this.#later(call, () => this.#finish(call), 5_000);
	}

	#finish(call: Call): void {
		if (call.state.status === "ended") return;
		call.state.status = "ended";
		for (const timer of call.timers) clearTimeout(timer);
		call.timers.clear();
		try {
			call.socket?.close();
		} catch {
			// Already closed.
		}
		if (this.#calls.get(call.accountId) === call) this.#calls.delete(call.accountId);
	}

	#later(call: Call, run: () => void, ms: number) {
		const timer = setTimeout(() => {
			call.timers.delete(timer);
			run();
		}, ms);
		(timer as { unref?: () => void }).unref?.();
		call.timers.add(timer);
	}

	#every(call: Call, run: () => void, ms: number) {
		const tick = () =>
			this.#later(
				call,
				() => {
					run();
					if (call.state.status !== "ended") tick();
				},
				ms,
			);
		tick();
	}
}
