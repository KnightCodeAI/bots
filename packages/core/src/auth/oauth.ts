import type { Database } from "@bots/ports";
import {
	type AccountRef,
	accountForIdentity,
	handleOf,
	linkIdentity,
	type Signups,
	SignupsClosed,
} from "./accounts.ts";
import { issueSession, sessionCookie } from "./session.ts";
import { cookie, randomToken, safeNext } from "./util.ts";

export type OAuthProvider = "github" | "google";

const STATE_COOKIE = "kb_oauth";
const STATE_TTL_MS = 10 * 60 * 1000;

export interface OAuthConfig {
	appOrigin: string;
	github: { clientId: string; clientSecret: string };
	google: { clientId: string; clientSecret: string };
	emulateGithubUrl?: string;
	emulateGoogleUrl?: string;
	fetch?: typeof fetch;
	signups?: Signups;
}

export interface Redirect {
	location: string;
	cookies: string[];
}

interface Endpoints {
	authorize: string;
	token: string;
	profile: string;
	emails?: string;
	scope: string;
	clientId: string;
	clientSecret: string;
}

function endpoints(config: OAuthConfig, provider: OAuthProvider): Endpoints {
	if (provider === "github") {
		const web = config.emulateGithubUrl ?? "https://github.com";
		const api = config.emulateGithubUrl ?? "https://api.github.com";
		return {
			authorize: `${web}/login/oauth/authorize`,
			token: `${web}/login/oauth/access_token`,
			profile: `${api}/user`,
			emails: `${api}/user/emails`,
			scope: "read:user user:email",
			...config.github,
		};
	}
	const emulator = config.emulateGoogleUrl;
	return {
		authorize: `${emulator ?? "https://accounts.google.com"}/o/oauth2/v2/auth`,
		token: emulator ? `${emulator}/oauth2/token` : "https://oauth2.googleapis.com/token",
		profile: emulator ? `${emulator}/oauth2/v2/userinfo` : "https://openidconnect.googleapis.com/v1/userinfo",
		scope: "openid email profile",
		...config.google,
	};
}

const callbackUrl = (config: OAuthConfig, provider: OAuthProvider) => `${config.appOrigin}/auth/${provider}/callback`;

export async function startOAuth(
	db: Database,
	config: OAuthConfig,
	provider: OAuthProvider,
	next: string,
	linkAccountId?: string,
): Promise<Redirect> {
	const endpoint = endpoints(config, provider);
	const state = randomToken(24);
	await db.system("start sign-in", (sql) =>
		sql.query(
			"INSERT INTO oauth_states (state, provider, next, created_at, link_account_id) VALUES ($1, $2, $3, $4, $5)",
			[state, provider, safeNext(next), Date.now(), linkAccountId ?? null],
		),
	);
	const url = new URL(endpoint.authorize);
	url.searchParams.set("client_id", endpoint.clientId);
	url.searchParams.set("redirect_uri", callbackUrl(config, provider));
	url.searchParams.set("scope", endpoint.scope);
	url.searchParams.set("state", state);
	if (provider === "google") url.searchParams.set("response_type", "code");
	return {
		location: url.toString(),
		cookies: [cookie(STATE_COOKIE, state, { path: "/auth", maxAgeSeconds: STATE_TTL_MS / 1000 })],
	};
}

function failed(reason: string): Redirect {
	return {
		location: `/signin?error=${reason}`,
		cookies: [cookie(STATE_COOKIE, "", { path: "/auth", maxAgeSeconds: 0 })],
	};
}

export interface OAuthCallback {
	provider: string;
	state: string;
	code: string;
	stateCookie: string | undefined;
	sessionAccountId?: string | undefined;
	userAgent?: string | undefined;
}

function linkFailed(next: string, provider: OAuthProvider, reason: string): Redirect {
	const url = new URL(next, "https://app.invalid");
	url.searchParams.set("link_error", reason);
	url.searchParams.set("link", provider);
	return {
		location: `${url.pathname}${url.search}`,
		cookies: [cookie(STATE_COOKIE, "", { path: "/auth", maxAgeSeconds: 0 })],
	};
}

export async function completeOAuth(
	db: Database,
	config: OAuthConfig,
	callback: OAuthCallback,
	signedIn?: (accountId: string, provider: OAuthProvider, linked: boolean) => Promise<void>,
	identified?: (accountId: string, provider: OAuthProvider, subject: string) => Promise<void>,
): Promise<Redirect> {
	const provider = callback.provider as OAuthProvider;
	if (provider !== "github" && provider !== "google") return failed("provider");
	const { state, code } = callback;
	if (!state || !code || callback.stateCookie !== state) return failed("state");
	const { rows } = await db.system("finish sign-in", (sql) =>
		sql.query<{ next: string; created_at: string; link_account_id: string | null }>(
			"DELETE FROM oauth_states WHERE state = $1 AND provider = $2 RETURNING next, created_at, link_account_id",
			[state, provider],
		),
	);
	const stored = rows[0];
	if (!stored || Date.now() - Number(stored.created_at) > STATE_TTL_MS) return failed("state");
	const linking = stored.link_account_id ?? undefined;
	if (linking && callback.sessionAccountId !== linking) return failed("state");

	const http = config.fetch ?? fetch;
	const endpoint = endpoints(config, provider);
	const token = await http(endpoint.token, {
		method: "POST",
		headers: { accept: "application/json", "content-type": "application/x-www-form-urlencoded" },
		body: new URLSearchParams({
			client_id: endpoint.clientId,
			client_secret: endpoint.clientSecret,
			code,
			redirect_uri: callbackUrl(config, provider),
			grant_type: "authorization_code",
		}),
	});
	const grant = (await token.json().catch(() => ({}))) as { access_token?: string };
	if (!token.ok || !grant.access_token) return failed("token");
	const auth = {
		authorization: `Bearer ${grant.access_token}`,
		accept: "application/json",
		"user-agent": "KnightCode Bots",
	};

	const profileResponse = await http(endpoint.profile, { headers: auth });
	if (!profileResponse.ok) return failed("profile");
	const profile = (await profileResponse.json()) as Record<string, unknown>;
	let identity: { subject: string; email?: string; emailVerified: boolean; name?: string };
	if (provider === "github") {
		const emails = endpoint.emails ? await http(endpoint.emails, { headers: auth }) : undefined;
		const list = emails?.ok ? ((await emails.json()) as { email: string; primary: boolean; verified: boolean }[]) : [];
		const primary = list.find((entry) => entry.primary) ?? list[0];
		identity = {
			subject: String(profile.id),
			email: primary?.email,
			emailVerified: primary?.verified === true,
			name: typeof profile.name === "string" ? profile.name : String(profile.login ?? ""),
		};
	} else {
		identity = {
			subject: String(profile.sub ?? profile.id),
			email: typeof profile.email === "string" ? profile.email : undefined,
			emailVerified: profile.email_verified === true || profile.verified_email === true,
			name: typeof profile.name === "string" ? profile.name : undefined,
		};
	}
	if (!identity.subject || identity.subject === "undefined") return failed("profile");

	if (linking) {
		const result = await db.system("link sign-in", (sql) =>
			linkIdentity(sql, linking, { provider, subject: identity.subject, email: identity.email }),
		);
		if (result === "elsewhere") return linkFailed(stored.next, provider, "elsewhere");
		if (result === "linked") {
			await signedIn?.(linking, provider, true).catch((error: unknown) => console.error("security log", error));
			await identified?.(linking, provider, identity.subject);
		}
		return { location: stored.next, cookies: [cookie(STATE_COOKIE, "", { path: "/auth", maxAgeSeconds: 0 })] };
	}

	let account: AccountRef & { linked: boolean };
	try {
		account = await db.system("sign in", (sql) => accountForIdentity(sql, { provider, ...identity }, config.signups));
	} catch (error) {
		if (error instanceof SignupsClosed) return failed("signups_closed");
		throw error;
	}
	if (account.linked) await identified?.(account.accountId, provider, identity.subject);
	const session = await issueSession(db, account.accountId, "web", callback.userAgent);
	await signedIn?.(account.accountId, provider, false).catch((error: unknown) => console.error("security log", error));
	const handle = await db.account(account.accountId, (sql) => handleOf(sql, account.accountId));
	const next = handle ? stored.next : `/handle?next=${encodeURIComponent(stored.next)}`;
	return {
		location: next,
		cookies: [sessionCookie(session), cookie(STATE_COOKIE, "", { path: "/auth", maxAgeSeconds: 0 })],
	};
}

export { STATE_COOKIE };
