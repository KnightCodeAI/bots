import { readAccount } from "@bots/core/account";
import { randomToken } from "@bots/core/auth";
import { type ComputerProvider, computerMeta, parseComputerName, setComputerMeta } from "@bots/core/computers";
import type { Database } from "@bots/ports";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { DockerComputerProvider } from "../providers/computer/docker/index.ts";
import { type E2BHandle, E2BComputerProvider } from "../providers/computer/e2b/index.ts";
import { FakeComputerProvider } from "../testing/fake-computer.ts";

function sharedFake(fake: FakeComputerProvider, file: string): FakeComputerProvider {
	const load = () => {
		if (existsSync(file)) fake.loadState(readFileSync(file, "utf8"));
	};
	const save = () => {
		mkdirSync(dirname(file), { recursive: true });
		writeFileSync(file, fake.saveState());
	};
	return new Proxy(fake, {
		get(target, property) {
			const value = Reflect.get(target, property, target) as unknown;
			if (typeof value !== "function" || property === "saveState" || property === "loadState") return value;
			return (...args: unknown[]) => {
				load();
				const result = (value as (...args: unknown[]) => unknown).apply(target, args);
				if (result instanceof Promise) return result.finally(save);
				save();
				return result;
			};
		},
	});
}

export interface ComputerSettings {
	provider: "e2b" | "docker" | "fake";
	e2b: { apiKey?: string; template: string; apiUrl?: string };
	supervisor?: { url: string; token: string };
	idleMs?: number;
	fakeStateDir?: string;
}

export function computerSettingsFrom(env: Readonly<Record<string, string | undefined>>): ComputerSettings {
	const idle = env.BOTS_DEV_SEED === "1" ? Number(env.BOTS_DEV_COMPUTER_IDLE_MS) : Number.NaN;
	const apiKey = env.E2B_API_KEY?.trim();
	const apiUrl = env.E2B_API_URL?.trim();
	const supervisorUrl = env.COMPUTER_SUPERVISOR_URL?.trim();
	const supervisorToken = env.COMPUTER_SUPERVISOR_TOKEN?.trim();
	return {
		provider:
			env.COMPUTER_PROVIDER?.trim() === "docker"
				? "docker"
				: env.COMPUTER_PROVIDER?.trim() === "fake" && env.BOTS_DEV_SEED === "1"
					? "fake"
					: "e2b",
		e2b: {
			template: env.E2B_TEMPLATE?.trim() || "knightcode-computer",
			...(apiKey ? { apiKey } : {}),
			...(apiUrl ? { apiUrl } : {}),
		},
		...(supervisorUrl && supervisorToken
			? { supervisor: { url: supervisorUrl.replace(/\/$/, ""), token: supervisorToken } }
			: {}),
		...(idle > 0 ? { idleMs: idle } : {}),
		...(env.BOTS_DEV_SEED === "1" && env.BOTS_DEV_FAKE_COMPUTER_DIR?.trim()
			? { fakeStateDir: env.BOTS_DEV_FAKE_COMPUTER_DIR.trim() }
			: {}),
	};
}

export function computerProviders(
	settings: ComputerSettings,
	database: Database,
): (computer: string) => ComputerProvider {
	const fakes = new Map<string, FakeComputerProvider>();
	return (computer) => {
		if (settings.provider === "fake") {
			const fake = fakes.get(computer) ?? new FakeComputerProvider();
			fakes.set(computer, fake);
			return settings.fakeStateDir
				? sharedFake(fake, join(settings.fakeStateDir, `${encodeURIComponent(computer)}.json`))
				: fake;
		}
		const { accountId } = parseComputerName(computer);
		const bridgeToken = () =>
			database.account(accountId, async (sql) => {
				const existing = await computerMeta(sql, computer, "bridge_token");
				if (existing) return existing;
				const token = randomToken(24);
				await setComputerMeta(sql, accountId, computer, "bridge_token", token);
				return token;
			});
		const bootEnv = async (): Promise<Record<string, string>> => {
			const timeZone = await database
				.account(accountId, async (sql) => (await readAccount(sql, accountId)).timeZone)
				.catch(() => undefined);
			return timeZone ? { TZ: timeZone } : {};
		};
		if (settings.provider === "docker") {
			if (!settings.supervisor)
				throw new Error(
					"The computer is not configured (COMPUTER_SUPERVISOR_URL and COMPUTER_SUPERVISOR_TOKEN are not set).",
				);
			return new DockerComputerProvider({
				supervisorUrl: settings.supervisor.url,
				supervisorToken: settings.supervisor.token,
				computer,
				bridgeToken,
				env: bootEnv,
			});
		}
		return new E2BComputerProvider({
			apiKey: settings.e2b.apiKey,
			template: settings.e2b.template,
			...(settings.e2b.apiUrl ? { apiUrl: settings.e2b.apiUrl } : {}),
			bridgeToken,
			env: bootEnv,
			load: () =>
				database.account(accountId, async (sql) => {
					const stored = await computerMeta(sql, computer, "e2b_sandbox");
					return stored ? (JSON.parse(stored) as E2BHandle) : undefined;
				}),
			save: (handle) =>
				database.account(accountId, (sql) =>
					setComputerMeta(sql, accountId, computer, "e2b_sandbox", handle && JSON.stringify(handle)),
				),
		});
	};
}
