import {
	databasePackageDir,
	databaseUrls,
	type Fanout,
	loginIsBound,
	migrationFolders,
	openDatabase,
	openFanout,
	type Database,
	UNBOUND_LOGIN_WARNING,
} from "@bots/db";
import { openJobAdder, type JobAdder } from "@bots/adapters/providers/jobs/graphile";
import { plaidFrom } from "@bots/adapters/providers/finance/plaid";
import { type StripeSettings, stripeSettingsFrom } from "@bots/adapters/providers/payment-wallet/stripe";
import type { BankData } from "@bots/core/payments";
import {
	type ChannelSettings,
	channelSettingsFrom,
	type BotHostConfig,
	type ComputerSettings,
	computerSettingsFrom,
	type ConnectorSettings,
	connectorSettingsFrom,
	type EventSettings,
	eventSettingsFrom,
	objectStorageFrom,
	type PushKeys,
	pushKeysFrom,
} from "@bots/adapters";
import type { OAuthConfig, Signups } from "@bots/core/auth";
import { type ModelsConfig, modelsConfigFrom } from "@bots/core/bots";
import { devVaultOrigins, importKek } from "@bots/core/vault";
import type { ObjectStorage } from "@bots/ports";
import type { WriteAdapter } from "@bots/core/actions";
import type { ComputerProvider } from "@bots/core/computers";

export interface ApiComposition {
	port: number;
	database: Database;
	fanout: Fanout;
	jobs: JobAdder;
	expectedMigrations: string[];
	sessionSecret: string;
	appOrigin: string;
	desktopOrigin: string;
	oauth: OAuthConfig;
	models: ModelsConfig;
	storage: ObjectStorage;
	kek: CryptoKey;
	adapters?: ReadonlyMap<string, WriteAdapter>;
	connectors: ConnectorSettings;
	channels: ChannelSettings;
	events: EventSettings;
	push?: PushKeys;
	computers: ComputerSettings;
	computerProvider?: (computer: string) => ComputerProvider;
	payments: { stripe: StripeSettings; bank?: BankData };
	devRoutes: boolean;
	devVaultOrigins: readonly string[];
	webRoot?: string;
	searchKey?: string;
	web?: BotHostConfig["web"];
	transcribeUrl?: string;
	close(): Promise<void>;
}

export async function composeApi(env: Readonly<Record<string, string | undefined>>): Promise<ApiComposition> {
	const urls = databaseUrls(env);
	const sessionSecret = env.SESSION_SECRET?.trim();
	if (!sessionSecret) throw new Error("SESSION_SECRET is not set");
	const encryptionKey = env.ENCRYPTION_KEY?.trim();
	if (!encryptionKey) throw new Error("ENCRYPTION_KEY is not set (32 random bytes, base64)");
	const kek = await importKek(encryptionKey);
	const storage = objectStorageFrom(env);
	const database = openDatabase(urls.url, { applicationName: "bots-api", poolMax: positive(env.DB_POOL_MAX) ?? 8 });
	if (!(await loginIsBound(database.pool).catch(() => true))) console.warn(`WARNING: ${UNBOUND_LOGIN_WARNING}`);
	const fanout = await openFanout({ connectionString: urls.url });
	const jobs = await openJobAdder(urls.url);
	const appOrigin = env.APP_ORIGIN?.trim() || "https://bots.knightcode.dev";
	return {
		port: positive(env.PORT) ?? 8080,
		database,
		fanout,
		jobs,
		expectedMigrations: migrationFolders(databasePackageDir(env)),
		sessionSecret,
		appOrigin,
		desktopOrigin: env.DESKTOP_ORIGIN?.trim() || "app://desktop",
		oauth: oauthConfig(env),
		connectors: connectorSettingsFrom(env, appOrigin),
		channels: channelSettingsFrom(env),
		...(env.TRANSCRIBE_API_URL?.trim() ? { transcribeUrl: env.TRANSCRIBE_API_URL.trim() } : {}),
		events: eventSettingsFrom(env),
		...(pushKeysFrom(env) ? { push: pushKeysFrom(env)! } : {}),
		computers: computerSettingsFrom(env),
		payments: { stripe: stripeSettingsFrom(env), ...(plaidFrom(env) ? { bank: plaidFrom(env)! } : {}) },
		models: modelsConfigFrom(env),
		storage,
		kek,
		devRoutes: env.BOTS_DEV_SEED === "1",
		devVaultOrigins: devVaultOrigins(env),
		...(env.BOTS_WEB_ROOT?.trim() ? { webRoot: env.BOTS_WEB_ROOT.trim() } : {}),
		...(env.EXA_API_KEY?.trim() ? { searchKey: env.EXA_API_KEY.trim() } : {}),
		async close() {
			await jobs.close();
			await fanout.close();
			await database.close();
		},
	};
}

function signupsFrom(env: Readonly<Record<string, string | undefined>>): Signups {
	const mode = env.SIGNUPS?.trim() || "open";
	if (mode === "open") return { open: true };
	if (mode !== "closed") throw new Error(`SIGNUPS must be open or closed, not "${mode}"`);
	const ownerEmail = env.OWNER_EMAIL?.trim().toLowerCase();
	if (!ownerEmail) console.warn("WARNING: SIGNUPS=closed without OWNER_EMAIL: no new account can be made.");
	return { open: false, ...(ownerEmail ? { ownerEmail } : {}) };
}

function oauthConfig(env: Readonly<Record<string, string | undefined>>): OAuthConfig {
	return {
		appOrigin: env.APP_ORIGIN?.trim() || "https://bots.knightcode.dev",
		signups: signupsFrom(env),
		github: { clientId: env.GITHUB_CLIENT_ID ?? "", clientSecret: env.GITHUB_CLIENT_SECRET ?? "" },
		google: { clientId: env.GOOGLE_CLIENT_ID ?? "", clientSecret: env.GOOGLE_CLIENT_SECRET ?? "" },
		...(env.EMULATE_GITHUB_URL ? { emulateGithubUrl: env.EMULATE_GITHUB_URL } : {}),
		...(env.EMULATE_GOOGLE_URL ? { emulateGoogleUrl: env.EMULATE_GOOGLE_URL } : {}),
	};
}


function positive(value: string | undefined): number | undefined {
	if (value === undefined || value.trim() === "") return undefined;
	const number = Number(value);
	if (!Number.isInteger(number) || number <= 0) throw new Error(`expected a positive whole number, got "${value}"`);
	return number;
}
