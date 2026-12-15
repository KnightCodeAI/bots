import { readDoc, writeDoc } from "@heygofer/core/account";
import { type ModelsConfig, meta, setMeta, THINKING_CHOICES } from "@heygofer/core/bots";
import type { ModelRef } from "@heygofer/protocol";
import type { Database, Sql } from "@heygofer/ports";
import { BACKGROUND_CONTEXT as context } from "@knightcode/chord/context";
import type pg from "pg";
import { accountModelsWithLocal } from "../desktop/local-models.ts";
import type { DesktopRelay } from "../desktop/relay.ts";
import type { RunningBot } from "../runs/runner.ts";

export const COMPUTER_MODEL = "computer-model";

export const SCREEN_TOOLS: ReadonlySet<string> = new Set([
	"computer_act",
	"computer_screenshot",
	"browser_act",
	"browser_steps",
	"browser_navigate",
	"browser_snapshot",
]);

const RETURN = "computer_return";

export async function computerModel(sql: Sql, accountId: string): Promise<ModelRef | undefined> {
	return (await readDoc<{ model?: ModelRef }>(sql, accountId, COMPUTER_MODEL, () => ({}))).model;
}

export async function setComputerModel(
	database: Database,
	config: { pool: pg.Pool; models: ModelsConfig; kek: CryptoKey; relay?: DesktopRelay },
	accountId: string,
	model: ModelRef | undefined,
): Promise<ModelRef | undefined> {
	let kept: ModelRef | undefined;
	if (model) {
		const registry = await accountModelsWithLocal({ ...config, database }, accountId);
		const found = registry.getModel(model.provider, model.modelId);
		if (!found) throw new Error("That model is not one of your providers' models.");
		if (!found.input.includes("image"))
			throw new Error(`${found.name} cannot read images, so it cannot see the screen.`);
		const thinking =
			found.reasoning && model.thinking && (THINKING_CHOICES as readonly string[]).includes(model.thinking)
				? { thinking: model.thinking }
				: {};
		kept = { provider: model.provider, modelId: model.modelId, ...thinking };
	}
	await database.account(accountId, (sql) => writeDoc(sql, accountId, COMPUTER_MODEL, kept ? { model: kept } : {}));
	return kept;
}

export async function followComputerUse(
	database: Database,
	bot: RunningBot,
	toolNames: readonly string[],
): Promise<void> {
	const { accountId, botId } = bot;
	const onScreen = toolNames.some((name) => SCREEN_TOOLS.has(name));
	const { computer, saved } = await database.account(accountId, async (sql) => ({
		computer: await computerModel(sql, accountId),
		saved: await meta(sql, botId, RETURN),
	}));
	if (onScreen && computer && !saved) {
		const root = await bot.harness.root(context);
		const agent = await root.agent(context);
		if (!agent.model || (agent.model.provider === computer.provider && agent.model.modelId === computer.modelId))
			return;
		const back = { model: agent.model, thinking: agent.thinkingLevel };
		await database.account(accountId, (sql) => setMeta(sql, accountId, botId, RETURN, JSON.stringify(back)));
		await root.configure(
			{
				model: { provider: computer.provider, modelId: computer.modelId },
				thinkingLevel: (computer.thinking as never) ?? agent.thinkingLevel,
			},
			context,
		);
		return;
	}
	if (!onScreen && saved) await returnFromComputer(database, bot);
}

export async function returnFromComputer(database: Database, bot: RunningBot): Promise<void> {
	const { accountId, botId } = bot;
	const saved = await database.account(accountId, (sql) => meta(sql, botId, RETURN));
	if (!saved) return;
	const back = JSON.parse(saved) as { model: { provider: string; modelId: string }; thinking: string };
	await (
		await bot.harness.root(context)
	).configure({ model: back.model, thinkingLevel: back.thinking as never }, context);
	await database.account(accountId, (sql) => setMeta(sql, accountId, botId, RETURN, ""));
}
