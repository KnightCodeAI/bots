// "All bots" in a bot's model picker: every bot the owner has (not archived ones) takes the model, and so do new bots.
import type { Bot, ModelRef } from "@knightcode/bots-protocol";
import { BOTS, type BotsStore } from "../state/store.ts";

/** Gives every listed bot `model` and makes it the model for new bots; resolves to how many bots changed. */
export async function giveAllBots(store: BotsStore, bots: readonly Bot[], model: ModelRef): Promise<number> {
	const changing = bots.filter(
		(bot) =>
			!bot.archived &&
			(bot.model?.provider !== model.provider ||
				bot.model?.modelId !== model.modelId ||
				bot.model?.thinking !== model.thinking),
	);
	await Promise.all(changing.map((bot) => store.api.updateBot({ botId: bot.id, model })));
	await store.api.updateAccount({ defaultModel: { provider: model.provider, modelId: model.modelId } });
	store.reload(BOTS);
	store.reload("account");
	return changing.length;
}
