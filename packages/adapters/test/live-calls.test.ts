import { afterEach, expect, it, vi } from "vitest";
import { DELEGATION_SETTLE_MS, LiveCallBusy, LiveCalls, type LiveSocket } from "../src/voice/live-calls.ts";

afterEach(() => {
	vi.useRealTimers();
});

const session = () =>
	new Response(JSON.stringify({ session: { id: "sess_1" }, transport: { sdp: "v=0 answer" } }), {
		status: 200,
		headers: { "content-type": "application/json" },
	});

function fakeSocket(): LiveSocket & { sent: string[]; say(event: Record<string, unknown>): void } {
	const heard: ((event: { data: unknown }) => void)[] = [];
	const socket = {
		readyState: 1,
		sent: [] as string[],
		addEventListener(type: string, listener: (event: { data: unknown }) => void) {
			if (type === "message") heard.push(listener);
		},
		send(data: string) {
			socket.sent.push(data);
		},
		close() {},
		say(event: Record<string, unknown>) {
			for (const listener of heard) listener({ data: JSON.stringify(event) });
		},
	};
	return socket;
}

it("refuses a second call for the account while the first is still being set up", async () => {
	let release!: () => void;
	const gate = new Promise<void>((resolve) => {
		release = resolve;
	});
	const calls = new LiveCalls({
		key: async () => {
			await gate;
			return "sk-test";
		},
		bot: async () => ({ bot: { name: "Ada", purpose: "" }, history: [] }),
		ask: async () => "ok",
		apiBase: "https://voice.example/v1",
		fetchImpl: async () => session(),
		openSocket: () => fakeSocket(),
	});
	const first = calls.start({ accountId: "acct", botId: "bot", sdp: "v=0 offer" });
	await expect(calls.start({ accountId: "acct", botId: "bot", sdp: "v=0 offer" })).rejects.toBeInstanceOf(LiveCallBusy);
	release();
	const started = await first;
	expect(calls.current("acct")?.callId).toBe(started.call.callId);
	expect(calls.end("acct", started.call.callId)).toBeDefined();
});

it("hands the bot only the words of the turn being delegated, not an earlier one the voice answered itself", async () => {
	vi.useFakeTimers();
	const asked: string[] = [];
	const socket = fakeSocket();
	const calls = new LiveCalls({
		key: async () => "sk-test",
		bot: async () => ({ bot: { name: "Ada", purpose: "" }, history: [] }),
		ask: async (_account, _bot, text) => {
			asked.push(text);
			return "Done.";
		},
		apiBase: "https://voice.example/v1",
		fetchImpl: async () => session(),
		openSocket: () => socket,
	});
	await calls.start({ accountId: "acct", botId: "bot", sdp: "v=0 offer" });
	socket.say({ type: "session.started" });
	socket.say({ type: "session.input_transcript.delta", delta: "how are you" });
	socket.say({ type: "session.output_transcript.delta", delta: "Great, thanks!" });
	socket.say({ type: "session.input_transcript.delta", delta: "add milk to my list" });
	socket.say({ type: "session.delegation.created", delegation: { id: "del_1", target: "client" } });
	await vi.advanceTimersByTimeAsync(DELEGATION_SETTLE_MS + 10);
	expect(asked).toEqual(["add milk to my list"]);
});
