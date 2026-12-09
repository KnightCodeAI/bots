// A skill's name is one name whatever Unicode form it was typed in.
import { expect, it } from "vitest";
import { sameSkillName } from "../src/skills/index.ts";

it("matches skill names without case and across Unicode forms", () => {
	expect(sameSkillName("Caf\u00e9 orders", "cafe\u0301 ORDERS ")).toBe(true);
	expect(sameSkillName("Café orders", "Cafe orders")).toBe(false);
});
