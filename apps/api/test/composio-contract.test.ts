import { afterAll, beforeAll, expect, it } from "vitest";
import { compare, probe } from "./support/composio-contract.ts";
import { COMPOSIO_TEST_KEY, startComposio } from "./support/composio-emulator.ts";

let composio: Awaited<ReturnType<typeof startComposio>>;
beforeAll(async () => {
	composio = await startComposio();
});
afterAll(() => composio.close());

const against = (fetch?: typeof globalThis.fetch) =>
	probe({
		baseUrl: composio.url,
		apiKey: COMPOSIO_TEST_KEY,
		keyToolkit: "github_mcp",
		keyTool: "GITHUB_MCP_GET_ME",
		triggerToolkit: "gmail",
		fetch,
	});

it("calls every endpoint the client uses and finds no difference between the emulator and itself", async () => {
	const seen = await against();
	expect(new Set(seen.map((seen) => seen.endpoint))).toEqual(
		new Set([
			"GET /toolkits",
			"GET /toolkits/{slug}",
			"GET /auth_configs",
			"POST /auth_configs",
			"POST /connected_accounts/link",
			"POST /connected_accounts",
			"GET /connected_accounts/{id}",
			"DELETE /connected_accounts/{id}",
			"GET /tools",
			"GET /tools/{slug}",
			"POST /tools/execute/{slug}",
			"GET /triggers_types",
			"GET /trigger_instances/active",
			"DELETE /trigger_instances/manage/{id}",
			"POST /files/upload/request",
		]),
	);
	expect(compare(seen, await against()).differences).toEqual([]);
});

it("reports a renamed field, a changed type and an answer the emulator never gives", async () => {
	const changed: typeof fetch = async (target, init) => {
		const response = await fetch(target, init);
		const path = new URL(String(target)).pathname;
		if (path.endsWith("/trigger_instances/manage/ti_bots_contract_check_missing")) return new Response(null, { status: 400 });
		if (path.endsWith("/api/v3/tools")) {
			const body = (await response.json()) as { items: Record<string, unknown>[] };
			const items = body.items.map(({ input_parameters, ...tool }) => ({ ...tool, inputParameters: input_parameters }));
			return Response.json({ ...body, items });
		}
		if (path.endsWith("/api/v3/tools/GMAIL_GET_PROFILE"))
			return Response.json({ ...((await response.json()) as object), tags: "readOnlyHint" });
		return response;
	};
	expect(compare(await against(), await against(changed)).differences).toEqual([
		"`DELETE /trigger_instances/manage/{id}` (deleteTrigger on a missing trigger): Composio answered 400 where the emulator answers 410.",
		"`GET /tools` `items[].input_parameters`: Composio never sends it; the emulator sends object.",
		"`GET /tools/{slug}` `tags`: Composio sends string where the emulator sends array.",
		"`GET /tools/{slug}` `tags[]`: Composio never sends it; the emulator sends string.",
	]);
});
