import { defaultSeed, type FakeSeed, seedFrom } from "@bots/protocol";
import { TEMPLATES } from "@bots/protocol/templates";
import { appendFileSync, existsSync, readFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test as base, expect, type Page } from "@playwright/test";

export const REAL = process.env.BOTS_BACKEND === "real";

const LEFTOVERS = fileURLToPath(new URL("../.e2e/leftover-accounts", import.meta.url));
const leftovers = () => (existsSync(LEFTOVERS) ? readFileSync(LEFTOVERS, "utf8").split(/\r?\n/).filter(Boolean) : []);

export const test = base.extend<{ seedName: string | undefined; extendSeed: ((seed: FakeSeed) => void) | undefined; account: string | undefined }>({
	seedName: [undefined, { option: true }],
	extendSeed: [undefined, { option: true }],
	account: [
		async ({ context, seedName, extendSeed }, use) => {
			if (!REAL) return use(undefined);
			let session = await context.request.post("/__dev/session", { data: { name: "Raghav" } }).catch(() => undefined);
			for (let attempt = 0; attempt < 30 && !session?.ok(); attempt++) {
				await new Promise((resolve) => setTimeout(resolve, 1_000));
				session = await context.request.post("/__dev/session", { data: { name: "Raghav" } }).catch(() => undefined);
			}
			if (!session) throw new Error("the dev server did not answer");
			expect(session.ok(), await session.text()).toBe(true);
			for (const leftover of leftovers()) {
				const cleared = await context.request.post("/__dev/delete", { data: { accountId: leftover }, timeout: 90_000 });
				expect(cleared.ok(), await cleared.text()).toBe(true);
			}
			rmSync(LEFTOVERS, { force: true });
			const seed = seedName
				? seedFrom((await (await context.request.get(`/__seed/${seedName}.json`)).json()) as Partial<FakeSeed>)
				: defaultSeed();
			if (seed.templates.length === 0) seed.templates = TEMPLATES;
			extendSeed?.(seed);
			const byBot = Object.fromEntries(seed.bots.flatMap((bot) => (seed.replies[bot.id] ? [[bot.name, seed.replies[bot.id]!]] : [])));
			const passInGroups = seed.groups.flatMap((group) => group.memberIds.filter((_, index) => index % 2 === 1).map((id) => seed.bots.find((bot) => bot.id === id)?.name ?? id));
			await context.request.post(`${process.env.BOTS_FAKE_MODEL_URL!.replace(/\/v1$/, "")}/__script`, { data: { byBot, passInGroups } });
			const { accountId } = (await session.json()) as { accountId: string };
			let failure: { error: unknown } | undefined;
			try {
				const seeded = await context.request.post("/__dev/seed", { data: seed, timeout: 90_000 });
				expect(seeded.ok(), await seeded.text()).toBe(true);
				await use(accountId);
			} catch (error) {
				failure = { error };
			}
			for (const open of context.pages()) await open.close().catch(() => undefined);
			const deleted = await context.request.post("/__dev/delete", { data: { accountId }, timeout: 90_000 }).catch(() => undefined);
			if (!deleted?.ok()) appendFileSync(LEFTOVERS, `${accountId}\n`);
			if (failure) throw failure.error;
			if (!deleted?.ok()) throw new Error(`the test account was not deleted: ${await deleted?.text()}`);
		},
		{ auto: true },
	],
});

export { expect };

export async function shownView(page: Page): Promise<string> {
	const { search, view, path } = await page.evaluate(() => ({
		path: location.pathname,
		search: location.search,
		view: (history.state as { kbView?: string } | null)?.kbView ?? "",
	}));
	if (search !== "") throw new Error(`the address shows a query: ${path}${search}`);
	return `${path}${view}`;
}
