import { ComposioClient } from "@heygofer/adapters/providers/integration/composio";
import { COMPOSIO_TEST_KEY, startComposio } from "./composio-emulator.ts";

const TOOL = ["slug", "name", "description", "toolkit.slug", "input_parameters", "tags[]", "version"];

export const READS: Record<string, string[]> = {
	"GET /toolkits": [
		"next_cursor",
		"items[].slug",
		"items[].name",
		"items[].auth_schemes[]",
		"items[].composio_managed_auth_schemes[]",
		"items[].meta.logo",
		"items[].meta.description",
		"items[].meta.categories[].name",
	],
	"GET /toolkits/{slug}": [
		"name",
		"auth_config_details[].mode",
		"auth_config_details[].fields.connected_account_initiation.required[].name",
		"auth_config_details[].fields.connected_account_initiation.required[].displayName",
	],
	"GET /auth_configs": ["items[].id", "items[].status", "items[].is_composio_managed", "items[].auth_scheme", "items[].toolkit.slug"],
	"POST /auth_configs": ["auth_config.id"],
	"POST /connected_accounts/link": ["connected_account_id", "redirect_url"],
	"POST /connected_accounts": ["id"],
	"GET /connected_accounts/{id}": ["status"],
	"DELETE /connected_accounts/{id}": [],
	"GET /tools": ["next_cursor", ...TOOL.map((path) => `items[].${path}`)],
	"GET /tools/{slug}": TOOL,
	"POST /tools/execute/{slug}": ["data", "successful", "error"],
	"GET /triggers_types": [
		"next_cursor",
		"items[].slug",
		"items[].name",
		"items[].description",
		"items[].toolkit.slug",
		"items[].config.required[]",
	],
	"GET /trigger_instances/active": [
		"next_cursor",
		"items[].id",
		"items[].trigger_name",
		"items[].connected_account_id",
		"items[].user_id",
		"items[].disabled_at",
	],
	"POST /trigger_instances/{slug}/upsert": ["trigger_id"],
	"DELETE /trigger_instances/manage/{id}": [],
	"POST /files/upload/request": ["key", "new_presigned_url"],
};

const NOT_CALLED: Record<string, string> = {
	"POST /trigger_instances/{slug}/upsert":
		"Composio creates a trigger only on an app account that works, and the check connects apps with a made-up key.",
};

const ENDPOINTS = Object.keys(READS).map((key) => {
	const [method, template] = key.split(" ") as [string, string];
	return { key, method, pattern: new RegExp(`^${template.replace(/\{[^}]+\}/g, "[^/]+")}$`) };
});

export type Observation = { call: string; endpoint: string; status: number; body: unknown };

export async function probe(input: {
	baseUrl: string;
	apiKey: string;
	keyToolkit: string;
	keyTool: string;
	triggerToolkit: string;
	fetch?: typeof fetch;
}): Promise<Observation[]> {
	const send = input.fetch ?? fetch;
	const seen: Observation[] = [];
	let call = "";
	const client = new ComposioClient({
		apiKey: input.apiKey,
		baseUrl: input.baseUrl,
		fetch: async (target, init) => {
			const response = await send(target, init);
			const method = init?.method ?? "GET";
			const path = new URL(String(target)).pathname.replace(/^.*\/api\/v3(?:\.1)?/, "");
			const endpoint = ENDPOINTS.find((known) => known.method === method && known.pattern.test(path))?.key;
			const body: unknown = await response
				.clone()
				.json()
				.catch(() => undefined);
			seen.push({ call, endpoint: endpoint ?? `${method} ${path}`, status: response.status, body });
			return response;
		},
		uploadFetch: async () => new Response(null, { status: 200 }),
	});
	const run = async <T>(label: string, action: () => Promise<T>): Promise<T | undefined> => {
		call = label;
		return action().catch(() => undefined);
	};
	const user = "bots-contract-check";
	let pending: string | undefined;
	let active: string | undefined;
	try {
		await run("catalog", () => client.catalog());
		pending = (await run("connect", () => client.connect("gmail", user, "https://example.com/return")))?.connectionId;
		if (pending) {
			const id = pending;
			await run("connectionStatus", () => client.connectionStatus(id));
			await run("execute on a pending account", () =>
				client.execute("GMAIL_GET_PROFILE", { connectionId: id, userId: user, args: {} }),
			);
		}
		active = (await run("connectWithKey", () => client.connectWithKey(input.keyToolkit, user, "contract-check-fake-key")))
			?.connectionId;
		if (active) {
			const id = active;
			await run("execute on an active account", () =>
				client.execute(input.keyTool, { connectionId: id, userId: user, args: {} }),
			);
		}
		await run("tools", () => client.tools("gmail"));
		await run("tool", () => client.tool("GMAIL_GET_PROFILE"));
		await run("triggerTypes", () => client.triggerTypes(input.triggerToolkit));
		await run("triggerInstances", () => client.triggerInstances(user));
		await run("deleteTrigger on a missing trigger", () => client.deleteTrigger("ti_bots_contract_check_missing"));
		await run("upload", () =>
			client.upload({
				toolkit: "gmail",
				tool: "GMAIL_SEND_EMAIL",
				name: "contract-check.txt",
				mimeType: "text/plain",
				bytes: new TextEncoder().encode("contract check"),
			}),
		);
		if (pending) {
			const id = pending;
			await run("deleteConnection", () => client.deleteConnection(id));
			await run("deleteConnection again", () => client.deleteConnection(id));
		}
	} finally {
		call = "cleanup";
		for (const id of [pending, active]) if (id) await client.deleteConnection(id).catch(() => false);
		for (const created of seen.filter((seen) => seen.endpoint === "POST /auth_configs")) {
			const id = (created.body as { auth_config?: { id?: string } } | undefined)?.auth_config?.id;
			if (id)
				await send(`${input.baseUrl}/auth_configs/${encodeURIComponent(id)}`, {
					method: "DELETE",
					headers: { "x-api-key": input.apiKey },
				}).catch(() => undefined);
		}
	}
	return seen.filter((seen) => seen.call !== "cleanup");
}

const ok = (status: number) => status >= 200 && status < 300;

const withArrays = (paths: string[]) => [
	...new Set(
		paths.flatMap((path) => {
			const segments = path.split(".");
			const arrays = segments.flatMap((segment, index) =>
				segment.endsWith("[]") ? [[...segments.slice(0, index), segment.slice(0, -2)].join(".")] : [],
			);
			return [...arrays, path];
		}),
	),
];

function typesAt(bodies: unknown[], path: string): Set<string> {
	const found = new Set<string>();
	const walk = (value: unknown, segments: string[]): void => {
		const [segment, ...rest] = segments;
		if (segment === undefined) {
			found.add(value === null ? "null" : Array.isArray(value) ? "array" : typeof value);
			return;
		}
		const child =
			value && typeof value === "object" && !Array.isArray(value)
				? (value as Record<string, unknown>)[segment.replace(/\[\]$/, "")]
				: undefined;
		if (child === undefined) found.add("missing");
		else if (!segment.endsWith("[]")) walk(child, rest);
		else if (Array.isArray(child)) for (const item of child) walk(item, rest);
		else found.add("missing");
	};
	for (const body of bodies) walk(body, path.split("."));
	return found;
}

export function compare(emulator: Observation[], live: Observation[]): { differences: string[]; unchecked: string[] } {
	const differences: string[] = [];
	const unchecked: string[] = [];
	const outcomes = (seen: Observation[], call: string, endpoint: string) =>
		new Set(
			seen
				.filter((seen) => seen.call === call && seen.endpoint === endpoint)
				.map((seen) => (ok(seen.status) ? "ok" : String(seen.status))),
		);
	const pairs = new Map(live.map((seen) => [`${seen.call}\n${seen.endpoint}`, seen]));
	for (const { call, endpoint } of pairs.values()) {
		const expected = outcomes(emulator, call, endpoint);
		const extra = [...outcomes(live, call, endpoint)].filter((outcome) => !expected.has(outcome));
		if (expected.size && extra.length)
			differences.push(
				`\`${endpoint}\` (${call}): Composio answered ${extra.join(", ")} where the emulator answers ${[...expected].join(", ")}.`,
			);
	}
	for (const endpoint of new Set([...emulator, ...live].map((seen) => seen.endpoint)))
		if (!READS[endpoint])
			differences.push(`The client calls \`${endpoint}\`, which this check does not know: add it to READS.`);
	for (const [endpoint, paths] of Object.entries(READS)) {
		if (NOT_CALLED[endpoint]) {
			unchecked.push(`\`${endpoint}\`: ${NOT_CALLED[endpoint]}`);
			continue;
		}
		if (!paths.length) continue;
		const bodies = (seen: Observation[]) =>
			seen.filter((seen) => seen.endpoint === endpoint && ok(seen.status)).map((seen) => seen.body);
		const ours = bodies(emulator);
		const theirs = bodies(live);
		if (!ours.length || !theirs.length) {
			unchecked.push(`\`${endpoint}\`: ${theirs.length ? "the emulator" : "Composio"} gave no successful answer.`);
			continue;
		}
		const unseen: string[] = [];
		for (const path of withArrays(paths)) {
			const expected = typesAt(ours, path);
			const found = typesAt(theirs, path);
			if (!expected.size || !found.size) {
				unseen.push(`\`${path}\``);
				continue;
			}
			const sent = [...found].filter((type) => type !== "missing");
			const modelled = [...expected].filter((type) => type !== "missing");
			if (!sent.length) {
				if (modelled.length)
					differences.push(
						`\`${endpoint}\` \`${path}\`: Composio never sends it; the emulator sends ${modelled.join(" or ")}.`,
					);
				continue;
			}
			const extra = sent.filter((type) => !modelled.includes(type));
			if (extra.length)
				differences.push(
					`\`${endpoint}\` \`${path}\`: Composio sends ${extra.join(" or ")} where the emulator sends ${[...expected].join(" or ")}.`,
				);
		}
		if (unseen.length) unchecked.push(`\`${endpoint}\`: no answer on one side held ${unseen.join(", ")}.`);
	}
	return { differences, unchecked };
}

export const report = ({ differences, unchecked }: { differences: string[]; unchecked: string[] }) =>
	[
		differences.length
			? "## Differences"
			: "Composio's live v3 API matches the emulator in every field and answer the client reads.",
		...differences.map((difference) => `- ${difference}`),
		"",
		"## Not checked",
		...unchecked.map((item) => `- ${item}`),
	].join("\n");

if (import.meta.main) {
	const apiKey = process.env.COMPOSIO_TEST_API_KEY;
	if (!apiKey) throw new Error("Set COMPOSIO_TEST_API_KEY to an API key of a Composio test project.");
	const emulator = await startComposio();
	try {
		const ours = await probe({
			baseUrl: emulator.url,
			apiKey: COMPOSIO_TEST_KEY,
			keyToolkit: "github_mcp",
			keyTool: "GITHUB_MCP_GET_ME",
			triggerToolkit: "gmail",
		});
		const theirs = await probe({
			baseUrl: "https://backend.composio.dev/api/v3",
			apiKey,
			keyToolkit: "coda",
			keyTool: "CODA_GET_USER_INFO",
			triggerToolkit: "coda",
		});
		console.log(report(compare(ours, theirs)));
	} finally {
		await emulator.close();
	}
}
