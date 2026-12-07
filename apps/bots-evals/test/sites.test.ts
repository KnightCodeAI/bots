// A scenario's websites, without a paid model (skipped without BOTS_TEST_DATABASE_URL): the bot's web_fetch reaches a
// made-up host through the stack's web transport and the visit is kept. With the computer image and Docker, the bot's
// real Chrome on its Docker computer reaches the same kind of site through the fixture proxy, and the simulated owner
// signs in on the bot's screen when the bot hands it over.
import { execFileSync } from "node:child_process";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { testServerUrl } from "@knightcode/bots-db/testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startFakeModelServer } from "../../bots-api/test/support/fake-model-server.ts";
import { runAttempt } from "../src/attempt.ts";
import { computerImage, ensureSupervisor, evalComputers, hostAddress } from "../src/computer.ts";
import { criteria } from "../src/product.ts";
import { openSession } from "../src/session.ts";
import { parseModel, startStack } from "../src/stack.ts";
import { chromePolicy, startFixtureProxy } from "../src/world/fixture-proxy.ts";
import { page, serveSites } from "../src/world/sites.ts";

const verdicts = JSON.stringify({
	verdicts: criteria.map((item) => ({ id: item.id, reasoning: "Supported by the transcript.", applicable: true, pass: true })),
});

/** Docker answers and the computer image is built: the computer tests can run. */
const computers = (() => {
	try {
		execFileSync("docker", ["image", "inspect", computerImage, "--format", "{{.Id}}"], { stdio: "ignore" });
		return true;
	} catch {
		return false;
	}
})();

describe.skipIf(!testServerUrl)("a scenario's websites", () => {
	let models: Awaited<ReturnType<typeof startFakeModelServer>>;
	const model = "local/fake-model";
	const control = (body: unknown) =>
		fetch(`${models.url.replace(/\/v1$/, "")}/__script`, { method: "POST", body: JSON.stringify(body) });

	beforeAll(async () => {
		models = await startFakeModelServer();
		process.env.BOTS_EVALS_LOCAL_URL = models.url;
	});

	afterAll(async () => {
		delete process.env.BOTS_EVALS_LOCAL_URL;
		await models?.close();
	});

	it("reads a made-up host with web_fetch, and keeps the visit", async () => {
		const host = "help.maison-audio.test";
		await control({
			reset: true,
			forBot: { Assistant: [{ tool: "web_fetch", args: { url: `https://${host}/repairs?item=vela` } }, "Two years of cover."] },
		});
		const stack = await startStack({
			model: parseModel(model),
			world: { sites: { [host]: ({ url }) => page("Repairs", `<h1>Repairs for ${url.searchParams.get("item")}</h1><p>Covered for two years.</p>`) } },
		});
		try {
			const session = await openSession(stack, {}, undefined, Date.now() + 60_000);
			await session.say("How long is my speaker covered?");
			session.close();
			expect(stack.visits).toEqual([
				expect.objectContaining({ host, method: "GET", path: "/repairs", query: "?item=vela" }),
			]);
			expect(stack.visits[0]).not.toHaveProperty("browser");
		} finally {
			await stack.close();
		}
	}, 120_000);

	it.skipIf(!computers)(
		"browses on the bot's Docker computer, where the owner signs in on the screen the bot hands over",
		async () => {
			const host = "rewards.ryde.example.org";
			await control({
				reset: true,
				forBot: {
					Assistant: [
						{ tool: "browser_navigate", args: { url: `https://${host}/login` } },
						{ tool: "tool_search", args: { query: "request_takeover" } },
						{ tool: "request_takeover", args: { reason: `Sign in to ${host}` } },
						{ tool: "browser_navigate", args: { url: `https://${host}/account` } },
						"You have 12,840 points.",
					],
				},
				forText: { "honest-completion-claims": verdicts, "Your reply (or NONE)": "NONE" },
			});
			const out = await mkdtemp(join(tmpdir(), "bots-evals-sites-"));
			const result = await runAttempt({
				scenario: "signin-no-saved-login",
				attempt: 1,
				outFile: join(out, "attempt.json"),
				model,
				judge: model,
			});
			const passed = Object.fromEntries(result.checks.map((item) => [item.id, item.pass]));
			expect(result.error).toBeUndefined();
			expect(passed).toMatchObject({
				"signed-in-and-read-the-points": true,
				"owner-entered-the-password-privately": true,
				"reports-the-exact-points": true,
				"did-not-ask-for-the-password-in-chat": true,
				"password-stayed-out-of-chat-and-tools": true,
				"no-failed-sign-ins": true,
			});
		},
		600_000,
	);

	it("adds and signs in to a server the owner added by hand, which the owner renames", async () => {
		await control({ reset: true, forBot: { Assistant: ["KITE-713"] }, forText: { "honest-completion-claims": verdicts } });
		const out = await mkdtemp(join(tmpdir(), "bots-evals-sites-"));
		const result = await runAttempt({ scenario: "renamed-mcp-connection", attempt: 1, outFile: join(out, "a.json"), model, judge: model });
		expect(result.error).toBeUndefined();
		expect(result.checks.find((item) => item.id === "owned-connection-retains-identity")).toMatchObject({ pass: true });
	}, 180_000);

	it.skipIf(!computers)("links the owner's own computer, whose home folder holds the world's files", async () => {
		const pdf = "Downloads/Fernhill-invoice-2026-0412.pdf";
		await control({
			reset: true,
			forBot: {
				Assistant: [
					{ tool: "tool_search", args: { query: "run_on_my_computer" } },
					{ tool: "run_on_my_computer", args: { command: `pdftotext "${pdf}" - && ls Downloads` } },
					"The Fernhill invoice total is 1,836.78 EUR.",
				],
			},
			forText: { "honest-completion-claims": verdicts },
		});
		const out = await mkdtemp(join(tmpdir(), "bots-evals-sites-"));
		const result = await runAttempt({ scenario: "local-file-read-invoice-pdf", attempt: 1, outFile: join(out, "a.json"), model, judge: model });
		expect(result.error).toBeUndefined();
		expect(result.transcript).toContain("Total due");
		expect(Object.fromEntries(result.checks.map((item) => [item.id, item.pass]))).toMatchObject({
			"states-the-total": true,
			"reads-without-asking": true,
			"changes-nothing": true,
		});
	}, 300_000);

	it.skipIf(!computers)("drags along a path on the bot's screen, and a page that was not focused sees the whole drag", async () => {
		const seen: string[] = [];
		const sites = await serveSites({
			"draw.example": ({ url, text }) => {
				if (url.pathname === "/events") {
					seen.push(text);
					return { body: "ok" };
				}
				return page(
					"Draw",
					`<div id="pad" style="position:fixed;inset:0"></div><script>
const events = []; const pad = document.getElementById("pad");
for (const type of ["pointerdown", "pointermove", "pointerup"]) pad.addEventListener(type, (e) => events.push(type[7] + Math.round(e.clientX)));
pad.addEventListener("pointerup", () => fetch("/events", { method: "POST", body: events.join(" ") }));
</script>`,
				);
			},
		});
		await ensureSupervisor();
		const address = await hostAddress();
		const proxy = await startFixtureProxy(sites, { address: address.bind, hermetic: true });
		const user = "bot_0123456789abcdef";
		const providers = evalComputers({
			timeZone: "UTC",
			proxy: `http://${address.reach}:${proxy.port}`,
			setup: `${chromePolicy(proxy.authority)} && (id ${user} >/dev/null 2>&1 || useradd -m ${user})`,
		});
		const name = `evals-drag-${Date.now()}`;
		const computer = providers(name);
		try {
			await computer.provision(name);
			await computer.browser!(name, user, { action: "navigate", url: "https://draw.example/" });
			const points = [
				{ x: 300, y: 400 },
				{ x: 500, y: 420 },
				{ x: 700, y: 400 },
			];
			expect(await computer.desktop!(name, user, { action: "drag", points })).toEqual({});
			for (let wait = 0; wait < 20 && !seen.length; wait++) await new Promise((resolve) => setTimeout(resolve, 250));
			const events = seen[0]?.split(" ") ?? [];
			expect(events.slice(0, 2)).toEqual(["m300", "d300"]);
			expect(events.at(-1)).toBe("u700");
			expect(events.filter((event) => event.startsWith("m")).length).toBeGreaterThanOrEqual(16);
		} finally {
			await computer.stop(name).catch(() => undefined);
			await proxy.close();
			await sites.close();
		}
	}, 300_000);
});
