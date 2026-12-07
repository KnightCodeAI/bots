// One isolated Bots for one attempt: a database of
// its own, a real bots-api process in this one, an account signed in through the development session, its model (a
// real provider with a key, or the fake model server in tests), one bot, and the world's apps connected through the
// fake integration provider. Apps on their own MCP server (Notion, Linear) are reached by their real host through a
// connector transport that answers from the world, and signed in with OAuth as the owner would. Closing it stops the
// process and drops the database.
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { parseEnv } from "node:util";
import { computerProviders, computerSettingsFrom, connectorSettingsFrom, publicOnlyFetch } from "@knightcode/bots-adapters";
import { type BrowserRequest, type BrowserResult, botUserFor, computerName } from "@knightcode/bots-core/computers";
import { applyBilling, grantCredits, recordUsage } from "@knightcode/bots-core/billing";
import { memoryObjectStorage } from "@knightcode/bots-adapters/testing";
import { migrateJobQueue, openJobAdder } from "@knightcode/bots-adapters/providers/jobs/graphile";
import type { ObservationProvider } from "@knightcode/bots-core/nudges";
import { NotesStore } from "@knightcode/bots-core/memory";
import { importKek } from "@knightcode/bots-core/vault";
import { openDatabase, openFanout, scopedDatabase } from "@knightcode/bots-db";
import { createTestDatabase, type TestDatabase } from "@knightcode/bots-db/testing";
import pg from "pg";
import type { ApiComposition } from "../../bots-api/src/composition.ts";
import { type ApiServer, startApi } from "../../bots-api/src/server.ts";
import { ensureSupervisor, evalComputers, hostAddress, ownerComputer } from "./computer.ts";
import type { World } from "./scenario.ts";
import { chromePolicy, startFixtureProxy } from "./world/fixture-proxy.ts";
import { serveSites, siteWebAccess, type Visit } from "./world/sites.ts";

/** The repository root. */
export const repository = join(import.meta.dirname, "..", "..", "..");

/** The environment with the repository's `.env` (ignored by git) beneath it: the environment wins. */
export async function loadEnvironment(): Promise<Record<string, string | undefined>> {
	const file = join(repository, ".env");
	if (!existsSync(file)) return { ...process.env };
	return { ...parseEnv(await readFile(file, "utf8")), ...process.env };
}

const KEYS: Record<string, string> = {
	anthropic: "ANTHROPIC_API_KEY",
	openai: "OPENAI_API_KEY",
	openrouter: "OPENROUTER_API_KEY",
	google: "GEMINI_API_KEY",
	xai: "XAI_API_KEY",
};

/** Where `local/<model>` is served: an OpenAI-compatible server on this machine (Ollama's by default). */
export const LOCAL_MODEL_URL = "http://127.0.0.1:11434/v1";

/** `provider/model`, with the provider's key from the environment; `local/<model>` needs no key and costs nothing. */
export function parseModel(value: string, env: Record<string, string | undefined> = process.env): Model {
	const slash = value.indexOf("/");
	if (slash <= 0) throw new Error(`Name a model as provider/model, not "${value}".`);
	const provider = value.slice(0, slash);
	if (provider === "local")
		return { provider, modelId: value.slice(slash + 1), devUrl: env.BOTS_EVALS_LOCAL_URL?.trim() || LOCAL_MODEL_URL };
	const variable = KEYS[provider] ?? `${provider.toUpperCase().replaceAll("-", "_")}_API_KEY`;
	const apiKey = env[variable]?.trim();
	if (!apiKey) throw new Error(`${variable} is not set for ${provider}.`);
	return { provider, modelId: value.slice(slash + 1), apiKey };
}

/** The model a run uses: a provider with its key, or the fake model server (`devUrl`). */
export interface Model {
	provider: string;
	modelId: string;
	apiKey?: string;
	/** The fake model server's base URL (tests): its ids are served as the provider `fake`. */
	devUrl?: string;
}

/** A signed-in account's requests to its own Bots. */
export interface Client {
	request(method: string, path: string, body?: unknown): Promise<{ status: number; body: any }>;
	cookie(): string;
}

/** One running Bots. */
export interface Stack {
	base: string;
	api: ApiServer;
	client: Client;
	accountId: string;
	botId: string;
	/** The world the attempt started from. */
	world: World;
	/** Requests to the world's websites, from the bot's web tools and its computer's browser. */
	visits: Visit[];
	/** Notes the bot already keeps about the owner, written as its own notes are (Bots has no owner route for them). */
	addNotes(notes: Array<{ area: string; text: string }>): Promise<void>;
	/** The owner's own computer's home folder now (the world's `localFiles`), linked through the desktop app. */
	ownerHome?(): Promise<Record<string, Buffer>>;
	/** The bot's Chrome on its computer, driven as the owner drives it after taking the screen; absent without one. */
	browser?(request: BrowserRequest): Promise<BrowserResult>;
	/** Owner-login queries on the attempt's database, for what a check reads directly. */
	query<R extends pg.QueryResultRow = pg.QueryResultRow>(text: string, values?: unknown[]): Promise<pg.QueryResult<R>>;
	close(): Promise<void>;
}

const SECRET = "bots-evals-session-secret";
/** 32 zero bytes: an attempt's data is thrown away with its database. */
const ENCRYPTION_KEY = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";

/** Boots Bots for one attempt in `world`, with `model`. */
export async function startStack(options: {
	model: Model;
	world: World;
	timeZone?: string;
	botName?: string;
	/** The model's thinking level; the account's default without it. */
	effort?: string;
	/** The bot gets its computer (a Docker computer through the supervisor), browsing through the world's sites. */
	computer?: boolean;
	/** The computer's browser reaches only the world's sites, nothing else on the web. */
	hermetic?: boolean;
}): Promise<Stack> {
	const { model, world } = options;
	const remote = world.apps?.remote ?? [];
	// Every made-up MCP host the connectors may reach: the apps' own servers and the servers the owner added by hand.
	const servers = [...remote, ...(world.customServers ?? [])];
	const database: TestDatabase = await createTestDatabase();
	const owner = new pg.Pool({ connectionString: database.ownerUrl, max: 2 });
	const closers: (() => Promise<unknown>)[] = [() => database.drop(), () => owner.end()];
	const close = async () => {
		for (const closer of closers.splice(0).reverse()) await closer().catch(() => undefined);
	};
	try {
		await migrateJobQueue(database.ownerUrl, "bots_app");
		const origin = await freeOrigin();
		const sites = await serveSites(world.sites ?? {});
		closers.push(() => sites.close());
		let computers: ReturnType<typeof evalComputers> | undefined;
		if (options.computer) {
			await ensureSupervisor();
			const address = await hostAddress();
			const proxy = await startFixtureProxy(sites, { address: address.bind, hermetic: options.hermetic ?? true });
			closers.push(() => proxy.close());
			computers = evalComputers({
				timeZone: options.timeZone ?? "UTC",
				proxy: `http://${address.reach}:${proxy.port}`,
				setup: chromePolicy(proxy.authority),
			});
		}
		// The machine bots use: E2B with E2B_API_KEY, or COMPUTER_PROVIDER=docker with a supervisor.
		const computerSettings = computerSettingsFrom(process.env);
		const opened = openDatabase(database.runtimeUrl, { applicationName: "bots-evals", poolMax: 8 });
		const fanout = await openFanout({ connectionString: database.runtimeUrl });
		const jobs = await openJobAdder(database.runtimeUrl);
		closers.push(async () => {
			await jobs.close();
			await fanout.close();
			await opened.close();
		});
		const composition: ApiComposition = {
			port: 0,
			database: opened,
			fanout,
			jobs,
			expectedMigrations: [],
			sessionSecret: SECRET,
			appOrigin: origin,
			desktopOrigin: "app://desktop",
			oauth: { appOrigin: origin, github: { clientId: "", clientSecret: "" }, google: { clientId: "", clientSecret: "" } },
			models: model.devUrl ? { devModel: { url: model.devUrl, ids: [model.modelId] } } : {},
			storage: memoryObjectStorage(),
			kek: await importKek(ENCRYPTION_KEY),
			devRoutes: true,
			devVaultOrigins: [],
			connectors: {
				...connectorSettingsFrom({ SANDBOX_ORIGIN: "http://sandbox.eval" }, origin),
				...(world.apps ? { integration: world.apps.provider } : {}),
				// The world's hosts are its own fakes, never the network; any other host is refused.
				allowPrivate: servers.map((app) => app.host),
				transport: async (url: URL, init: RequestInit) => {
					const site = servers.find((app) => app.host === url.host)?.site;
					if (!site) throw new Error(`${url.host} is not part of this world.`);
					return site(new Request(url, init));
				},
			},
			channels: { mailDomain: "bots.eval.example", slack: {} },
			events: {},
			payments: { stripe: {} },
			computers: computerSettings,
			...(computers ? { computerProvider: computers } : {}),
			...(sites.hosts.length ? { web: siteWebAccess(sites, publicOnlyFetch()) } : {}),
			async close() {},
		};
		// A scenario's made-up systems (a build server, a CRM) are sources its bot's preparation reads.
		const observations = (world as { observations?: ObservationProvider[] }).observations;
		const api = await startApi(composition, { idleMs: 120_000, ...(observations ? { observations: () => observations } : {}) });
		closers.push(() => api.stop());
		const base = `http://127.0.0.1:${api.port}`;
		const client = session(base);
		const ok = async (method: string, path: string, body?: unknown) => {
			const response = await client.request(method, path, body);
			if (response.status >= 400) throw new Error(`${method} ${path} answered ${response.status}: ${JSON.stringify(response.body)}`);
			return response.body;
		};
		const { accountId } = (await ok("POST", "/__dev/session", {})) as { accountId: string };
		// The owner's plan and credits, so the bot's computer can start where one is configured.
		await scopedDatabase(opened.pool).account(accountId, async (sql) => {
			await grantCredits(sql, accountId, 2_000, `evals:${accountId}`);
			await applyBilling(sql, accountId, [{ type: "plan", status: "trialing", at: Date.now() }]);
		});
		if (model.apiKey) await ok("POST", `/api/providers/${encodeURIComponent(model.provider)}`, { apiKey: model.apiKey });
		await ok("PATCH", "/api/account", {
			defaultModel: {
				provider: model.devUrl ? "fake" : model.provider,
				modelId: model.modelId,
				...(options.effort ? { thinking: options.effort } : {}),
			},
			...(options.timeZone ? { timeZone: options.timeZone } : {}),
		});
		const bot = (await ok("POST", "/api/bots", { name: options.botName ?? "Assistant" })) as { id: string };
		// The attempt's computers stop with it: a Docker container or an E2B sandbox left running keeps costing.
		closers.push(async () => {
			const providers = computers ?? computerProviders(computerSettings, scopedDatabase(opened.pool));
			for (const name of [computerName(accountId), computerName(accountId, bot.id)])
				await providers(name)
					.stop(name)
					.catch(() => undefined);
		});
		if (world.rules) await ok("PATCH", "/api/settings/approvals", { rules: world.rules });
		// Model spend earlier this month, as the usage page and the caps count it.
		if (world.seedUsageUsd)
			await scopedDatabase(opened.pool).account(accountId, (sql) =>
				recordUsage(sql, accountId, [{ botId: bot.id, model: "evals/seeded", input: 0, output: 0, cost: world.seedUsageUsd! }]),
			);
		// The owner's own computer, linked as the desktop app links it, with the world's files in its home folder.
		const home = world.localFiles
			? await ownerComputer({
					origin: base,
					accountId,
					ticket: async () => ((await ok("POST", "/api/tickets", { scope: "socket" })) as { ticket: string }).ticket,
					files: world.localFiles,
				})
			: undefined;
		if (home) {
			closers.push(() => home.close());
			const linked = async () =>
				(await owner.query("SELECT 1 FROM leases WHERE key = $1 AND expires_at > clock_timestamp()", [`desktop:${accountId}`])).rowCount;
			for (let attempt = 0; attempt < 100 && !(await linked()); attempt++) await new Promise((resolve) => setTimeout(resolve, 100));
			if (!(await linked())) throw new Error("The owner's computer did not link.");
		}
		// The owner's saved logins, as the vault keeps them: the username, the password, and an authenticator key if any.
		for (const login of world.logins ?? [])
			await ok("POST", "/api/vault", {
				kind: "login",
				name: login.label,
				origin: login.origin,
				value: JSON.stringify({
					username: login.username,
					password: login.password,
					...(login.authenticatorKey ? { authenticator: login.authenticatorKey } : {}),
				}),
			});
		if (world.notificationRule) await ok("PATCH", "/api/settings/preparation", { rule: world.notificationRule });
		// Each app is connected as the owner connects it, and given to the bot.
		for (const appId of world.apps?.services ?? []) await ok("POST", `/api/connections/${appId}`, { skills: false });
		// A remote server's sign-in: its page answers at once with the redirect back to Bots, which the owner's browser follows.
		const signIn = async (appId: string, site: (request: Request) => Promise<Response>) => {
			const { authorizeUrl } = (await ok("POST", `/api/connections/${appId}`, { skills: false })) as { authorizeUrl?: string };
			if (!authorizeUrl) throw new Error(`${appId} did not ask for a sign-in.`);
			const back = (await site(new Request(authorizeUrl))).headers.get("location");
			if (!back) throw new Error(`${appId}'s sign-in did not send the owner back.`);
			const done = await client.request("GET", new URL(back).pathname + new URL(back).search);
			if (done.status !== 302) throw new Error(`${appId}'s sign-in answered ${done.status}: ${JSON.stringify(done.body)}`);
		};
		for (const app of remote) await signIn(app.appId, app.site);
		// A server the owner added by hand, by its address, signed in the same way.
		const custom: Array<{ appId: string }> = [];
		for (const server of world.customServers ?? []) {
			const { id } = (await ok("POST", "/api/connections", {
				name: server.name,
				url: `https://${server.host}/mcp`,
				auth: { kind: "oauth" },
			})) as { id: string };
			await signIn(id, server.site);
			custom.push({ appId: id });
		}
		const connected = [...remote, ...custom];
		const appIds = [...(world.apps?.services ?? []), ...connected.map((app) => app.appId)];
		if (appIds.length) {
			const catalog = (await ok("POST", "/api/catalog", {})) as { entries: Array<{ id: string; connection?: { status: string } }> };
			for (const app of connected) {
				const status = catalog.entries.find((entry) => entry.id === app.appId)?.connection?.status;
				if (status !== "connected") throw new Error(`${app.appId} is ${status} after its sign-in.`);
			}
			await ok("PUT", `/api/bots/${bot.id}/apps`, { appIds });
		}
		await ok("PATCH", `/api/bots/${bot.id}`, {
			approvals: world.approvals ?? "auto",
			...(options.computer ? { computerAccess: true } : {}),
			...(world.preparation ? { preparation: true } : {}),
		});
		return {
			base,
			api,
			client,
			accountId,
			botId: bot.id,
			world,
			visits: sites.visits,
			addNotes: (notes) =>
				scopedDatabase(opened.pool).account(accountId, async (sql) => {
					const store = new NotesStore(sql, accountId, bot.id);
					for (const [index, note] of notes.entries())
						await store.write({
							name: `${note.area} ${index + 1}: ${note.text.slice(0, 50)}`,
							description: note.text.slice(0, 120),
							body: note.text,
						});
				}),
			...(home ? { ownerHome: () => home.files() } : {}),
			...(computers
				? {
						browser: async (request: BrowserRequest) => {
							const name = computerName(accountId);
							const result = await computers!(name).browser?.(name, await botUserFor(bot.id), request);
							if (!result) throw new Error("The bot's computer has no browser.");
							return result;
						},
					}
				: {}),
			query: (text, values) => owner.query(text, values),
			close,
		};
	} catch (error) {
		await close();
		throw error;
	}
}

/** A free local origin for the site (the process listens on its own port). */
async function freeOrigin(): Promise<string> {
	const probe = createServer();
	await new Promise<void>((resolve) => probe.listen(0, "127.0.0.1", resolve));
	const origin = `http://127.0.0.1:${(probe.address() as AddressInfo).port}`;
	await new Promise((resolve) => probe.close(resolve));
	return origin;
}

/** A browser's cookies for `base`, as the web app sends them. */
function session(base: string): Client {
	const jar = new Map<string, string>();
	const cookie = () => [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
	return {
		cookie,
		async request(method, path, body) {
			const response = await fetch(`${base}${path}`, {
				method,
				headers: { cookie: cookie(), "content-type": "application/json", origin: base },
				...(body === undefined ? {} : { body: JSON.stringify(body) }),
				redirect: "manual",
			});
			for (const header of response.headers.getSetCookie()) {
				const [pair] = header.split(";");
				const [name, ...value] = pair!.split("=");
				if (value.join("=") === "") jar.delete(name!);
				else jar.set(name!, value.join("="));
			}
			const text = await response.text();
			let parsed: unknown = text;
			try {
				parsed = text ? JSON.parse(text) : undefined;
			} catch {}
			return { status: response.status, body: parsed };
		},
	};
}
