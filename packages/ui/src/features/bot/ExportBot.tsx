import type { Bot } from "@heygofer/protocol";
import { Download } from "../../primitives/icons/index.ts";
import { Button } from "../../primitives/Button.tsx";
import { type BotsStore, useStore } from "../../client/store.ts";

export async function exportRecipe(store: BotsStore, bot: Bot): Promise<void> {
	const recipe = await store.api.exportBot({ botId: bot.id });
	const url = URL.createObjectURL(new Blob([JSON.stringify(recipe, null, 2)], { type: "application/json" }));
	const link = document.createElement("a");
	link.download = `${bot.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "bot"}.json`;
	link.href = url;
	link.click();
	URL.revokeObjectURL(url);
}

export function ExportBot({ bot }: { bot: Bot }) {
	const store = useStore();
	return (
		<Button variant="subtle" size="sm" onClick={() => void exportRecipe(store, bot)}>
			<Download size={14} /> Export recipe
		</Button>
	);
}
