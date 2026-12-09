import type { GithubAppConfig } from "../providers/source-control/github/index.ts";

export interface EventSettings {
	githubApp?: GithubAppConfig;
	appEventsSecret?: string;
}

export function eventSettingsFrom(env: Readonly<Record<string, string | undefined>>): EventSettings {
	const value = (name: string) => env[name]?.trim() || undefined;
	const appId = value("GITHUB_APP_ID");
	const privateKey = value("GITHUB_APP_PRIVATE_KEY");
	const webhookSecret = value("GITHUB_APP_WEBHOOK_SECRET");
	const apiUrl = value("EMULATE_GITHUB_URL");
	const appEventsSecret = value("COMPOSIO_WEBHOOK_SECRET");
	return {
		...(appId && privateKey
			? { githubApp: { appId, privateKey, ...(webhookSecret ? { webhookSecret } : {}), ...(apiUrl ? { apiUrl } : {}) } }
			: {}),
		...(appEventsSecret ? { appEventsSecret } : {}),
	};
}
