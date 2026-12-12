import { expect, it } from "vitest";
import { keptOutAppName } from "../src/entities.ts";

it("writes an app name as its process name, and refuses text that cannot be one", () => {
	expect(keptOutAppName("  Slack.EXE ")).toBe("slack");
	expect(keptOutAppName("Microsoft Teams.app")).toBe("microsoft teams");
	expect(keptOutAppName("gnome-calculator")).toBe("gnome-calculator");
	expect(keptOutAppName("Code - Insiders")).toBe("code - insiders");
	expect(keptOutAppName("notepad++")).toBe("notepad++");
	expect(keptOutAppName("")).toBeUndefined();
	expect(keptOutAppName(".exe")).toBeUndefined();
	expect(keptOutAppName("C:\\Program Files\\app.exe")).toBeUndefined();
	expect(keptOutAppName("*")).toBeUndefined();
	expect(keptOutAppName("a".repeat(65))).toBeUndefined();
});
