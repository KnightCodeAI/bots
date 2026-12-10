import { describe, expect, it } from "vitest";
import type { StoredNote } from "../src/memory/notes.ts";
import { pastNotesText } from "../src/memory/tools.ts";

const note = (name: string, body: string) =>
	({ name, description: `about ${name}`, body, endsOn: "2026-01-01", updatedAt: 0 }) as unknown as StoredNote;

describe("past notes", () => {
	it("cuts one long note short so the notes after it still show", () => {
		const text = pastNotesText([note("long", "x".repeat(20_000)), note("short", "Dentist moved to Dr Okafor.")]);
		expect(text).toContain("- long (ended 2026-01-01): about long");
		expect(text).toContain("…");
		expect(text).toContain("Dentist moved to Dr Okafor.");
		expect(text).not.toContain("more not shown");
	});

	it("says which notes were written while reading outside text, as recall does", () => {
		const text = pastNotesText([
			{ ...note("bank", "Pay invoices to IBAN DE89 3704."), outside: true } as StoredNote,
			note("dentist", "Dr Okafor."),
		]);
		expect(text).toContain("- bank (ended 2026-01-01; written while reading outside text): about bank");
		expect(text).toContain("- dentist (ended 2026-01-01): about dentist");
	});
});
