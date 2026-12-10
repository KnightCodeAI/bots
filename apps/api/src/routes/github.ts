import { appUrl, type GithubAppConfig, installationDetails, userInstallations } from "@bots/adapters/providers/source-control/github";
import type { Principal } from "@bots/core/auth";
import type { GitHubSettings } from "@bots/protocol";
import type { Handlers, RouteDependencies } from "./index.ts";

export interface GitHubRoutes {
	app?: GithubAppConfig;
}

async function githubSettings(deps: RouteDependencies, principal: Principal): Promise<GitHubSettings> {
	const { accountId } = principal;
	const app = deps.githubRoutes.app;
	const read = () =>
		deps.database.account(accountId, async (sql) => ({
			subjects: (await sql.query<{ subject: string }>("SELECT subject FROM identities WHERE provider = 'github'")).rows.map((row) => row.subject),
			installations: (await sql.query<{ installation_id: string }>("SELECT installation_id FROM source_control_installations")).rows,
		}));
	let { subjects, installations } = await read();
	if (installations.length === 0 && subjects.length > 0 && app) {
		const found = (await Promise.all(subjects.map((subject) => userInstallations(app, subject).catch(() => [])))).flat();
		if (found.length > 0) {
			await deps.database.account(accountId, async (sql) => {
				for (const id of found)
					await sql.query("INSERT INTO source_control_installations (installation_id, account_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [id, accountId]);
			});
			({ subjects, installations } = await read());
		}
	}
	const details = await Promise.all(installations.map((row) => installationDetails(app, row.installation_id).catch(() => undefined)));
	const page = await appUrl(app).catch(() => undefined);
	return {
		...(page ? { installUrl: `${page}/installations/new` } : {}),
		githubLinked: subjects.length > 0,
		installations: details.filter((item): item is NonNullable<typeof item> => item !== undefined),
	};
}

export const GITHUB_HANDLERS: Handlers = {
	getGitHubSettings: async (deps, principal) => githubSettings(deps, principal),
};
