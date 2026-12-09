import { describe, expect, it } from "vitest";
import { TEMPLATE_AREAS, TEMPLATES } from "../src/templates.ts";

describe("templates", () => {
	it("cover the spec's 44 roles in its areas, with unique ids", () => {
		expect(TEMPLATES).toHaveLength(44);
		expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(44);
		for (const t of TEMPLATES) expect(TEMPLATE_AREAS).toContain(t.area);
	});

	it("each offer three different example tasks a bot can take", () => {
		for (const t of TEMPLATES) {
			expect(new Set(t.starters).size, t.id).toBe(3);
			for (const task of t.starters ?? []) expect(task.length, task).toBeLessThanOrEqual(200);
		}
	});
});
