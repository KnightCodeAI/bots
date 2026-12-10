import { describe, expect, it } from "vitest";
import { hmac, hmacVerify } from "../src/auth/util.ts";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

describe("signed values", () => {
	it("accept only the exact signature text, not another spelling of the same bytes", async () => {
		const signature = await hmac("secret", "panel:payload");
		expect(await hmacVerify("secret", "panel:payload", signature)).toBe(true);
		const last = ALPHABET.indexOf(signature.at(-1)!);
		const sameBytes = ALPHABET[(last & ~3) | ((last + 1) & 3)]!;
		const respelled = `${signature.slice(0, -1)}${sameBytes}`;
		expect(respelled).not.toBe(signature);
		expect(await hmacVerify("secret", "panel:payload", respelled)).toBe(false);
	});
});
