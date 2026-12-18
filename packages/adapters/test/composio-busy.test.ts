import { expect, it } from "vitest";
import { ComposioClient } from "../src/providers/integration/composio/index.ts";

const executed = { successful: true, data: { messages: ["hi"] } };
const tool = { slug: "GMAIL_FETCH_EMAILS", toolkit: { slug: "gmail" }, tags: ["readOnlyHint"] };
const call = { connectionId: "ca_1", userId: "acct-1", args: {} };

function client(answers: Response[]) {
	const sent: { method: string; path: string }[] = [];
	const waits: number[] = [];
	const composio = new ComposioClient({
		apiKey: "test-key",
		baseUrl: "https://composio.example/api/v3",
		fetch: async (input, init) => {
			sent.push({ method: init?.method ?? "GET", path: new URL(String(input)).pathname });
			return answers.shift()!;
		},
		wait: async (ms) => void waits.push(ms),
	});
	return { composio, sent, waits };
}

const busy = (status: number, retryAfter?: string) =>
	new Response("busy", { status, ...(retryAfter ? { headers: { "retry-after": retryAfter } } : {}) });

it("asks again once, after the wait Composio names, when a lookup is refused as busy", async () => {
	const { composio, sent, waits } = client([busy(429, "2"), Response.json(tool)]);
	expect(await composio.tool("GMAIL_FETCH_EMAILS")).toEqual(tool);
	expect(sent).toHaveLength(2);
	expect(waits).toEqual([2_000]);
});

it("runs a read again once when Composio refuses it as busy", async () => {
	const { composio, sent, waits } = client([busy(503), Response.json(executed)]);
	expect(await composio.execute("GMAIL_FETCH_EMAILS", { ...call, read: true })).toEqual({ messages: ["hi"] });
	expect(sent.map((request) => request.method)).toEqual(["POST", "POST"]);
	expect(waits).toHaveLength(1);
	expect(waits[0]).toBeGreaterThanOrEqual(1_000);
	expect(waits[0]).toBeLessThan(2_000);
});

it("never sends an action again, and says Composio was busy", async () => {
	const { composio, sent, waits } = client([busy(429), Response.json(executed)]);
	await expect(composio.execute("GMAIL_SEND_EMAIL", call)).rejects.toThrow(/Composio.*busy.*429/);
	expect(sent).toHaveLength(1);
	expect(waits).toEqual([]);
});

it("gives up after the second refusal of a read and says it was tried twice", async () => {
	const { composio, sent } = client([busy(429), busy(429)]);
	await expect(composio.execute("GMAIL_FETCH_EMAILS", { ...call, read: true })).rejects.toThrow(/busy.*tried twice/);
	expect(sent).toHaveLength(2);
});

it("waits at most 5 seconds whatever Composio asks", async () => {
	const { composio, waits } = client([busy(429, "120"), Response.json(tool)]);
	await composio.tool("GMAIL_FETCH_EMAILS");
	expect(waits).toEqual([5_000]);
});

it("never sends a connection request again", async () => {
	const configs = { items: [{ id: "ac_1", status: "ENABLED", is_composio_managed: true, toolkit: { slug: "gmail" } }] };
	const linked = { connected_account_id: "ca_1", redirect_url: "https://x.example" };
	const { composio, sent } = client([Response.json(configs), busy(503), Response.json(linked)]);
	await expect(composio.connect("gmail", "acct-1", "https://app.example/callback")).rejects.toThrow(/busy/);
	expect(sent.filter((request) => request.method === "POST")).toHaveLength(1);
});

it("waits 1 to 2 seconds when Composio names a date rather than seconds", async () => {
	const { composio, waits } = client([busy(429, "Wed, 21 Oct 2026 07:28:00 GMT"), Response.json(tool)]);
	await composio.tool("GMAIL_FETCH_EMAILS");
	expect(waits[0]).toBeGreaterThanOrEqual(1_000);
	expect(waits[0]).toBeLessThan(2_000);
});

it("lists trigger instances only once, since their sync is retried by its own job", async () => {
	const { composio, sent } = client([busy(503), Response.json({ items: [], next_cursor: null })]);
	await expect(composio.triggerInstances("acct-1")).rejects.toThrow(/busy/);
	expect(sent).toHaveLength(1);
});
