import type { Bot, ModelRef } from "@heygofer/protocol";
import { BOTS, type BotsStore } from "../../client/store.ts";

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
