import { describe, expect, it } from "vitest";
import { parseSkillFile } from "../src/skills/index.ts";

describe("a skill only the owner starts", () => {
	it("is read from disable-model-invocation, and only from a true value", () => {
		const skill = (flag: string) =>
			parseSkillFile(
				`---\nname: release\ndescription: Cut a release.\ndisable-model-invocation: ${flag}\n---\n\nSteps.`,
				"x",
			);
		expect(skill("true")).toMatchObject({ name: "release", ownerOnly: true });
		expect(skill("false")).not.toHaveProperty("ownerOnly");
		expect(parseSkillFile("---\nname: plain\ndescription: d\n---\n\nSteps.", "x")).not.toHaveProperty("ownerOnly");
	});
});
