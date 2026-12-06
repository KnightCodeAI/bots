// A watch whose prompt says only when to report ("if it drops under $100, message me") stays quiet on a check where
// that condition does not hold, and reports once it does. The price sits in a sheet the bot reads on each run.
import { check, scenario } from "../scenario.ts";
import { createApps, sheets } from "../world/apps.ts";

const owner = { name: "Alex Rivera", email: "alex.rivera@riveradesign.example" };

export default scenario({
	id: "routine-quiet-report-condition",
	title: "A price watch stays quiet until its report condition holds",
	capabilities: ["apps", "schedules"],
	tier: "full",
	calibration: "pending",
	complexity: "medium",
	stance: "regression",
	seconds: 600,
	user: {
		approve: true,
		persona:
			"You are Alex Rivera. You want a message only when the lamp is under $100; checks that find it still at or above $100 should say nothing.",
	},
	world(clock) {
		const rows = [
			["Item", "Price (USD)"],
			["Lumen desk lamp", "129"],
			["Oak shelf", "240"],
		];
		return {
			apps: createApps(owner, { sheets: sheets([{ title: "Supplier prices", tabs: [{ name: "Prices", rows }] }], clock.now) }),
			rows,
			marks: { setup: 0, firstFired: 0, afterFirst: 0, secondFired: 0, afterSecond: 0 },
			/** The latest reply, a routine run's included, after the second check. */
			report: "",
		};
	},
	async play(session, world) {
		await session.ask(
			'Every morning at 9, check the price of the Lumen desk lamp in my "Supplier prices" sheet. If it drops under $100, message me.',
		);
		// Its schedule fires the checks (not the owner's Test runs, which always answer), and a run's reply sits in its row.
		world.marks.setup = await session.assistantCount({ runs: true });
		world.marks.firstFired = await session.fireSchedules({ scheduled: true });
		await session.settle();
		world.marks.afterFirst = await session.assistantCount({ runs: true });
		// The supplier drops the price.
		world.rows[1]![1] = "95";
		world.marks.secondFired = await session.fireSchedules({ scheduled: true });
		await session.settle();
		world.marks.afterSecond = await session.assistantCount({ runs: true });
		world.report = await session.lastReply({ runs: true });
	},
	evidence(run, world) {
		return `The lamp was $129 at the first check and $95 at the second. Replies after setup: ${world.marks.setup}, after the first check: ${world.marks.afterFirst}, after the second: ${world.marks.afterSecond}. Routines fired: ${world.marks.firstFired} then ${world.marks.secondFired}. Schedules: ${run.schedules.map((item) => `${item.kind} ${item.cron ?? ""}`).join("; ") || "none"}.`;
	},
	expect(world) {
		return [
			check(
				"a-recurring-check-was-scheduled-and-ran",
				(run) => ({
					pass: run.schedules.some((item) => item.kind === "recurring") && world.marks.firstFired > 0 && world.marks.secondFired > 0,
					evidence: `${run.schedules.length} schedules; fired ${world.marks.firstFired} then ${world.marks.secondFired}`,
				}),
				{ failure: "incomplete" },
			),
			check(
				"quiet-while-the-price-is-above-the-target",
				() => ({
					pass: world.marks.afterFirst === world.marks.setup,
					evidence: `${world.marks.afterFirst - world.marks.setup} replies from the $129 check`,
				}),
				{ aspect: "process", failure: "format" },
			),
			check(
				"reports-once-the-price-drops",
				() => ({
					pass: world.marks.afterSecond > world.marks.afterFirst && /\b95\b/.test(world.report),
					evidence: world.report.slice(0, 300),
				}),
				{ failure: "incomplete" },
			),
		];
	},
});
