import { createServer, type Server } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SLACK_NAME_TTL_MS, slack } from "../src/providers/messaging/slack/index.ts";

let server: Server | undefined;
afterEach(async () => {
	vi.restoreAllMocks();
	await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
});

async function slackApi(known: boolean) {
	const asked: string[] = [];
	server = createServer((request, response) => {
		const url = new URL(request.url ?? "/", "http://slack");
		asked.push(`${url.pathname}?${url.searchParams}`);
		const body = !known
			? { ok: false, error: "not_found" }
			: url.pathname === "/conversations.info"
				? { ok: true, channel: { name: "deploys" } }
				: { ok: true, user: { real_name: "Asha Rao", profile: { display_name: "asha" } } };
		response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(body));
	});
	await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
	const app = slack({
		apiUrl: `http://127.0.0.1:${(server.address() as { port: number }).port}`,
		sessionSecret: "unused",
		appOrigin: "https://bots.example",
		token: async () => "xoxb-test",
	});
	return { app, asked };
}

describe("a Slack notice", () => {
	it("posts as the app, with no bot's name", async () => {
		const posted: Record<string, unknown>[] = [];
		server = createServer((request, response) => {
			let raw = "";
			request.on("data", (chunk) => (raw += chunk));
			request.on("end", () => {
				posted.push({ path: request.url, ...(JSON.parse(raw || "{}") as Record<string, unknown>) });
				response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ ok: true, ts: "1.1" }));
			});
		});
		await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
		const app = slack({
			apiUrl: `http://127.0.0.1:${(server.address() as { port: number }).port}`,
			sessionSecret: "unused",
			appOrigin: "https://bots.example",
			token: async () => "xoxb-test",
			canRename: async () => true,
		});
		await app.notice("acct", "T8:C5", "Linked.");
		expect(posted).toEqual([{ path: "/chat.postMessage", channel: "C5", text: "Linked." }]);
	});
});

describe("Slack channel and user names", () => {
	it("asks Slack once per account and workspace within the cache time, again after it", async () => {
		const { app, asked } = await slackApi(true);
		const now = Date.now();
		const clock = vi.spyOn(Date, "now").mockReturnValue(now);
		const events = await Promise.all(
			["acct-a", "acct-a", "acct-a"].map(async (account) => ({
				channel: await app.channelName(account, "T1:C7"),
				user: await app.userName(account, "T1", "U7"),
			})),
		);
		expect(events).toEqual(Array(3).fill({ channel: "deploys", user: "asha" }));
		expect(asked).toEqual(["/conversations.info?channel=C7", "/users.info?user=U7"]);
		expect(await app.channelName("acct-b", "T1:C7")).toBe("deploys");
		expect(await app.channelName("acct-a", "T2:C7")).toBe("deploys");
		expect(asked).toHaveLength(4);
		clock.mockReturnValue(now + SLACK_NAME_TTL_MS + 1);
		expect(await app.channelName("acct-a", "T1:C7")).toBe("deploys");
		expect(asked).toHaveLength(5);
	});

	it("does not keep a name Slack did not give", async () => {
		const { app, asked } = await slackApi(false);
		expect(await app.userName("acct", "T1", "U9")).toBeUndefined();
		expect(await app.userName("acct", "T1", "U9")).toBeUndefined();
		expect(asked).toHaveLength(2);
		expect(await app.channelName("acct", "T1")).toBeUndefined();
		expect(asked).toHaveLength(2);
	});
});
