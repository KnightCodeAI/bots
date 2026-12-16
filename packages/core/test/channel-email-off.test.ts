import { expect, it } from "vitest";
import type { Sql } from "@heygofer/ports";
import { channels } from "../src/channels/settings.ts";

const sql = {
	query: async (text: string) => ({
		rows: text.includes("FROM handles") ? [{ handle: "ada" }] : [],
		rowCount: 0,
	}),
} as unknown as Sql;

it("a server with a mail domain gives the account its address", async () => {
	const listed = await channels(sql, "account", "mail.example.com");
	expect(listed.address).toBe("ada@mail.example.com");
	expect(listed.emailOff).toBeUndefined();
});

it("a server with no mail domain says email is off instead of naming an address that reaches nobody", async () => {
	const listed = await channels(sql, "account");
	expect(listed.address).toBeUndefined();
	expect(listed.emailOff).toBe(true);
});
