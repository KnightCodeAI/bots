import { draftFromDemonstration, type TeachEvent, Teaching } from "@bots/core/skills";
import { addCard } from "@bots/core/threads";
import { parseComputerName } from "@bots/core/computers";
import type { SkillDraft } from "@bots/protocol";
import { type BotActionsConfig, cardsChanged } from "./actions.ts";
import { type BotComputersConfig, computerBrowser, computerDesktop } from "./computers.ts";
import { type BotMemoryConfig, helperOf } from "./memory.ts";

const recording = new Map<string, Promise<void>>();
const SETTLE_MS = 15_000;

export function noteTeachingWork(botId: string, work: Promise<void>): void {
	recording.set(botId, work);
	void work.finally(() => {
		if (recording.get(botId) === work) recording.delete(botId);
	});
}

export async function stopTeaching(
	config: BotMemoryConfig & Pick<BotActionsConfig, "pool">,
	accountId: string,
	botId: string,
	sessionId: string,
): Promise<SkillDraft> {
	const helper = await helperOf(config, accountId, botId);
	if (!helper) throw new Error("The bot has no model to draft with.");
	const pending = recording.get(botId);
	if (pending) await Promise.race([pending, new Promise((resolve) => setTimeout(resolve, SETTLE_MS))]);
	const shown = await config.database.account(accountId, (sql) => new Teaching(sql, accountId, botId).stop(sessionId));
	const draft = await draftFromDemonstration(shown, helper);
	await config.database.account(accountId, (sql) =>
		addCard(sql, accountId, botId, { type: "skill-draft", draft, state: "draft" }),
	);
	await cardsChanged(config.pool, botId);
	return draft;
}

export async function recordTeaching(
	computers: BotComputersConfig,
	computer: string,
	botId: string,
	events: TeachEvent[],
	typing: string,
): Promise<void> {
	const { accountId } = parseComputerName(computer);
	const teaching = <T>(work: (session: Teaching) => Promise<T>) =>
		computers.database.account(accountId, (sql) => work(new Teaching(sql, accountId, botId)));
	const sessionId = await teaching((session) => session.recording());
	if (!sessionId) return;
	for (const event of events) {
		const shot = await computerDesktop(computers, computer, botId, { action: "screenshot", always: true });
		const page = await computerBrowser(computers, computer, botId, { action: "snapshot" });
		await teaching((session) => session.recordStep(sessionId, event, shot.image?.data, page.snapshot));
	}
	await teaching((session) => session.setTyping(sessionId, typing));
}
