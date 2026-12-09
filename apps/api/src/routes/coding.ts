import { type BotCodingConfig, stopCodingRun } from "@bots/adapters";
import { appUrl, installationDetails, userInstallations } from "@bots/adapters/providers/source-control/github";
import type { Principal } from "@bots/core/auth";
import { listModels, ownedBot } from "@bots/core/bots";
import { codingModel, codingSignIn, setCodingModel, signedInProviders } from "@bots/core/runs";
import type { CodingSettings } from "@bots/protocol";
import type { Handlers, RouteDependencies } from "./index.ts";
import { HttpError } from "./index.ts";

export interface CodingRoutes {
	config: BotCodingConfig;
}

async function codingSettings(deps: RouteDependencies, principal: Principal): Promise<CodingSettings> {
	const { accountId } = principal;
	const app = deps.codingRoutes.config.githubApp;
	const signedIn = await signedInProviders(deps.credentials(accountId));
	const read = () =>
		deps.database.account(accountId, async (sql) => ({
			model: await codingModel(sql, accountId),
			subjects: (await sql.query<{ subject: string }>("SELECT subject FROM identities WHERE provider = 'github'")).rows.map((row) => row.subject),
			installations: (await sql.query<{ installation_id: string }>("SELECT installation_id FROM source_control_installations")).rows,
		}));
	let { model, subjects, installations } = await read();
	if (installations.length === 0 && subjects.length > 0 && app) {
		const found = (await Promise.all(subjects.map((subject) => userInstallations(app, subject).catch(() => [])))).flat();
		if (found.length > 0) {
			await deps.database.account(accountId, async (sql) => {
				for (const id of found)
					await sql.query("INSERT INTO source_control_installations (installation_id, account_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [id, accountId]);
			});
			({ model, subjects, installations } = await read());
		}
	}
	const linked = subjects.length > 0;
	const details = await Promise.all(installations.map((row) => installationDetails(app, row.installation_id).catch(() => undefined)));
	const page = await appUrl(app).catch(() => undefined);
	return {
		...(model ? { model } : {}),
		signedIn,
		...(page ? { installUrl: `${page}/installations/new` } : {}),
		githubLinked: linked,
		installations: details.filter((item): item is NonNullable<typeof item> => item !== undefined),
	};
}

export const CODING_HANDLERS: Handlers = {
	getCodingSettings: async (deps, principal) => codingSettings(deps, principal),
	setCodingModel: async (deps, principal, { model }) => {
		if (model) {
			if ((await codingSignIn(deps.credentials(principal.accountId), model.provider)) !== "oauth")
				throw new HttpError(400, "invalid", "Pick a model from a provider you signed in to.");
			const known = (await listModels(deps.models, deps.credentials(principal.accountId))).some(
				(item) => item.provider === model.provider && item.modelId === model.modelId,
			);
			if (!known) throw new HttpError(400, "invalid", "That model is not available to this account.");
		}
		await deps.database.account(principal.accountId, (sql) =>
			setCodingModel(sql, principal.accountId, model ? { provider: model.provider, modelId: model.modelId, ...(model.thinking ? { thinking: model.thinking } : {}) } : null),
		);
		return codingSettings(deps, principal);
	},
	stopCodingRun: async (deps, principal, { botId, runId }) => {
		await deps.database.account(principal.accountId, (sql) => ownedBot(sql, botId));
		await stopCodingRun(deps.codingRoutes.config, principal.accountId, runId);
		return { ok: true as const };
	},
};
