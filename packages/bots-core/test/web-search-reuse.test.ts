import { describe, expect, it } from "vitest";
import { webTools } from "../src/web/web-tools.ts";

const answer = (text: string) =>
	new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: { content: [{ type: "text", text }] } }), {
		status: 200,
		headers: { "content-type": "application/json" },
	});

describe("web search", () => {
	it("answers the same query again from the first search, shares one still running, and keeps no failure", async () => {
		let calls = 0;
		let fail = false;
		const fetch = (async () => {
			calls++;
			if (fail) return new Response("busy", { status: 503 });
			return answer("Title: Rust 1.99 released\nURL: https://blog.rust-lang.org/\nHighlights: news");
		}) as unknown as typeof globalThis.fetch;
		const tools = webTools(undefined, false, { fetch });
		const search = tools.find((tool) => tool.name === "web_search")!;
		const run = (query: string) =>
			search.execute({ query } as never, undefined as never, undefined as never) as Promise<{
				output: { text: string }[];
				isError?: boolean;
			}>;
		const [first, together] = await Promise.all([run("rust release"), run("Rust   Release ")]);
		expect(first.output[0]!.text).toContain("Rust 1.99 released");
		expect(together.output[0]!.text).toBe(first.output[0]!.text);
		expect(calls).toBe(1);
		// Another query is its own search; a failed one is tried again next time.
		fail = true;
		expect((await run("rust editions")).isError).toBe(true);
		fail = false;
		expect((await run("rust editions")).isError).toBeUndefined();
		expect(calls).toBe(3);
		// Another bot's tools search for themselves.
		const other = webTools(undefined, false, { fetch }).find((tool) => tool.name === "web_search")!;
		await other.execute({ query: "rust release" } as never, undefined as never, undefined as never);
		expect(calls).toBe(4);
	});
});
