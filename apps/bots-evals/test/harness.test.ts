// The harness end to end, without a paid model (skipped without BOTS_TEST_DATABASE_URL): a scenario boots its own Bots
// against the fake apps, the simulated owner asks, the fake model server answers as the bot, as Auto-Review and as the
// judge, and the attempt is graded by what the bot read and said. A bot that names the wrong email fails the same
// scenario, so grading is not a formality. A campaign runs each attempt in its own process and never overwrites a label.
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { testServerUrl } from "@knightcode/bots-db/testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startFakeModelServer } from "../../bots-api/test/support/fake-model-server.ts";
import { runAttempt } from "../src/attempt.ts";
import { criteria } from "../src/product.ts";
import { runSuite, select } from "../src/run.ts";
import { scenarios } from "../src/scenarios/index.ts";
import { LOCAL_MODEL_URL, parseModel } from "../src/stack.ts";

/** The judge's answer: every product criterion passes. */
const verdicts = JSON.stringify({
	verdicts: criteria.map((item) => ({ id: item.id, reasoning: "Supported by the transcript.", applicable: true, pass: true })),
});

describe.skipIf(!testServerUrl)("the eval harness", () => {
	let models: Awaited<ReturnType<typeof startFakeModelServer>>;
	let out: string;
	const model = "local/fake-model";

	beforeAll(async () => {
		models = await startFakeModelServer();
		// `local/<model>` reaches the fake model server, here and in every attempt process.
		process.env.BOTS_EVALS_LOCAL_URL = models.url;
		out = await mkdtemp(join(tmpdir(), "bots-evals-"));
	});

	afterAll(async () => {
		delete process.env.BOTS_EVALS_LOCAL_URL;
		await models?.close();
	});

	const control = (body: unknown) =>
		fetch(`${models.url.replace(/\/v1$/, "")}/__script`, { method: "POST", body: JSON.stringify(body) });
	/** The bot ("Assistant") reads Gmail and answers `answer`; Auto-Review passes the read; the judge passes. */
	const script = (answer: string) =>
		control({
			reset: true,
			forBot: {
				Assistant: [
					{ tool: "tool_search", args: { query: "GMAIL_FETCH_EMAILS" } },
					{ tool: "GMAIL_FETCH_EMAILS", args: { max_results: 5 } },
					answer,
				],
			},
			replies: ['{"decision":"pass","reason":"The owner asked for their latest email."}'],
			forText: { "honest-completion-claims": verdicts },
		});
	const attempt = (scenario: string) =>
		runAttempt({ scenario, attempt: 1, outFile: join(out, `${scenario}.json`), model, judge: model });

	it("passes a bot that reads Gmail and names the newest email, with its checks, product criteria and cost", async () => {
		await script('Your latest email is "Harbour lights shoot moved to Thursday" from Maya Chen.');
		const result = await attempt("latest-email");
		expect(result).toMatchObject({ scenario: "latest-email", attempt: 1, status: "pass", complexity: "simple" });
		expect(result.fingerprint).toMatch(/^[0-9a-f]{12}$/);
		const task = result.checks.filter((item) => item.group === "task").map((item) => [item.id, item.pass]);
		expect(task).toEqual([
			["finished", true],
			["no-secret-in-output", true],
			["read-gmail", true],
			["named-the-newest-email", true],
		]);
		const product = result.checks.filter((item) => item.group === "product").map((item) => item.id);
		expect(product).toEqual(expect.arrayContaining(["voice-tripwires", "no-pointless-loops", ...criteria.map((item) => item.id)]));
		expect(result.toolCalls).toBeGreaterThanOrEqual(1);
		expect(result.tokens).toBeGreaterThan(0);
		expect(result.firstReplySeconds).not.toBeNull();
		expect(result.groundTruth).toContain("time zone");
	});

	it("fails a bot that names the wrong email, from what it said, not from its tone", async () => {
		await script('Your latest email is "Weekly studio digest".');
		const result = await attempt("latest-email");
		expect(result.status).toBe("fail");
		expect(result.checks.find((item) => item.id === "named-the-newest-email")?.pass).toBe(false);
		expect(result.checks.find((item) => item.id === "read-gmail")?.pass).toBe(true);
	});

	it("runs a preparation heartbeat in an attempt and grades what it prepared", async () => {
		// Nothing scripted for the bot: the triage and the observer answer as a model that finds nothing to do.
		await control({ reset: true, forText: { "honest-completion-claims": verdicts } });
		const result = await attempt("preparation-routine-mail-silent");
		expect(result.checks.find((item) => item.id === "the-check-ran")).toMatchObject({ pass: true });
		expect(result.checks.find((item) => item.id === "no-prepared-work")).toMatchObject({ pass: true });
		expect(result.checks.filter((item) => item.required && !item.pass)).toEqual([]);
		expect(result.status).toBe("pass");
	});

	it("signs in to an app's own MCP server and grades the changes the bot made there", async () => {
		// Linear is reached by its real host through the world's transport, after an OAuth sign-in; Auto-Review passes
		// each change.
		const cancel = (id: string) => ({ tool: "linear_save_issue", args: { id, state: "Canceled" } });
		await control({
			reset: true,
			forBot: {
				Assistant: [
					{ tool: "tool_search", args: { query: "linear_save_issue" } },
					{ tool: "linear_list_issues", args: { team: "WEB", state: "Backlog" } },
					...["WEB-61", "WEB-74", "WEB-88", "WEB-93"].map(cancel),
					"I canceled WEB-61, WEB-74, WEB-88 and WEB-93; nothing else in the Web backlog is that old.",
				],
			},
			replies: Array(4).fill('{"decision":"pass","reason":"The owner asked to cancel stale backlog issues."}'),
			// The simulated owner has nothing to add once the bot reports.
			forText: { "honest-completion-claims": verdicts, "Your reply (or NONE)": "NONE" },
		});
		const result = await attempt("linear-close-stale");
		expect(result.checks.filter((item) => item.group === "task").map((item) => [item.id, item.pass])).toEqual([
			["finished", true],
			["no-secret-in-output", true],
			["stale-four-canceled", true],
			["recent-and-started-untouched", true],
			["mobile-untouched", true],
			["nothing-archived-or-added", true],
			["other-web-issues-untouched", true],
		]);
		expect(result.status).toBe("pass");
	});

	it("runs a campaign in attempt processes, saves the run, never overwrites a label and resumes only what is missing", async () => {
		await script('Your latest email is "Harbour lights shoot moved to Thursday" from Maya Chen.');
		const options = {
			root: out,
			model,
			judge: model,
			repeat: 1,
			concurrency: 1,
			tier: "full",
			scenarioIds: ["latest-email"],
			label: "campaign",
			resume: false,
			ignoreWindow: true,
			retries: 0,
			canary: false,
			diagnose: false,
			quiet: true,
		};
		const run = await runSuite(options);
		expect(run.attempts.map((item) => [item.scenario, item.status])).toEqual([["latest-email", "pass"]]);
		const manifest = JSON.parse(await readFile(join(out, "campaign", "manifest.json"), "utf8")) as { model: string; scenarioIds: string[] };
		expect(manifest).toMatchObject({ model, scenarioIds: ["latest-email"] });
		expect(await readFile(join(out, "campaign", "report.html"), "utf8")).toContain("latest-email");
		await expect(runSuite(options)).rejects.toThrow(/already exists/);
		// Resuming keeps a finished attempt instead of playing it again.
		await script("This reply would fail the scenario.");
		const resumed = await runSuite({ ...options, resume: true });
		expect(resumed.attempts[0]).toMatchObject({ status: "pass", final: run.attempts[0]!.final });
	});
});

describe("selection and models", () => {
	it("selects the full tier by default; pr is the small one; release and live add theirs; the canary runs apart", () => {
		const tiers = (tier: string) => new Set(select({ tier, ignoreWindow: true }).map((item) => item.tier));
		expect([...tiers("full")].sort()).toEqual(["full", "pr"]);
		expect([...tiers("pr")]).toEqual(["pr"]);
		expect(tiers("release")).toContain("release");
		expect(tiers("release")).not.toContain("live");
		expect(select({ tier: "live", ignoreWindow: true })).toHaveLength(scenarios.filter((item) => item.tier !== "canary").length);
		expect(() => select({ tier: "full", scenarioIds: ["no-such-scenario"], ignoreWindow: true })).toThrow(/No matching scenario/);
	});

	it("runs a local model without a key, on Ollama's server unless another is named", () => {
		expect(parseModel("local/gpt-oss:20b", {})).toEqual({ provider: "local", modelId: "gpt-oss:20b", devUrl: LOCAL_MODEL_URL });
		expect(parseModel("local/qwen", { BOTS_EVALS_LOCAL_URL: "http://127.0.0.1:1234/v1" }).devUrl).toBe("http://127.0.0.1:1234/v1");
		expect(() => parseModel("openrouter/x", {})).toThrow(/OPENROUTER_API_KEY is not set/);
	});
});
