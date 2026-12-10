import { expect, it } from "vitest";
import { explainAction } from "../src/approvals/gate.ts";

const empty = { query: async () => ({ rows: [], rowCount: 0 }) };
const context = {
	database: { account: async <T>(_id: string, work: (sql: never) => Promise<T>) => work(empty as never) } as never,
	accountId: "acc_1",
	botId: "bot_1",
	outside: async () => true,
	runGrant: async () => undefined,
};
const fetch = {
	tool: "gmail.GMAIL_FETCH_MESSAGE_BY_THREAD_ID",
	title: "Gmail: fetch thread",
	target: "gmail",
	args: {},
};
const send = {
	tool: "gmail.GMAIL_SEND_EMAIL",
	title: "Gmail: send email",
	target: "gmail",
	args: { to: "ana@example.com" },
};

it("lets a read of the owner's app go after outside text, and still asks before a send", async () => {
	const read = await explainAction(context as never, fetch, { read: true });
	expect(read).toMatchObject({ outcome: "asks", because: expect.stringMatching(/approval mode is Ask/) });
	const write = await explainAction(context as never, send);
	expect(write).toMatchObject({ outcome: "asks", because: expect.stringMatching(/read outside text/) });
	expect(await explainAction(context as never, fetch)).toMatchObject({
		because: expect.stringMatching(/read outside text/),
	});
});
