// How the skills library says how often and when a skill was used.
import { expect, it } from "vitest";
import { usedText } from "../src/features/skills/Library.tsx";

const now = Date.UTC(2026, 11, 6, 12);
const day = 86_400_000;

it("says how many times and when, or only when for a single use", () => {
	expect(usedText(undefined, undefined, now)).toBe("Not used yet");
	expect(usedText(now - 1_000, 1, now)).toBe("Used today");
	expect(usedText(now - 1_000, 12, now)).toBe("Used 12 times, last today");
	expect(usedText(now - day, 3, now)).toBe("Used 3 times, last yesterday");
	expect(usedText(now - 5 * day, undefined, now)).toBe("Used 5 days ago");
});
