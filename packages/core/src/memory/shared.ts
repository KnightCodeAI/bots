import type { NotesStore, StoredNote } from "./notes.ts";

export interface SharedNotes {
	put(note: { name: string; description: string; body: string; type: StoredNote["type"] }): Promise<void>;
}

const PRIVATE = [
	/[\w.+-]+@[\w-]+\.[\w.]+/,
	/\+?\d[\d\s().-]{8,}\d/,
	/\b\d{3}-\d{2}-\d{4}\b/,
	/\b(?:\d[ -]?){13,19}\b/,
	/\b(password|passcode|pin|secret|token|api key|private key|ssn|passport)\b/i,
	/\b(diagnos\w*|prescri\w*|therapy|medication|pregnan\w*|illness|salary|debt|bank account)\b/i,
	/\b\d+\s+\w+\s+(street|st|avenue|ave|road|rd|lane|ln|drive|dr)\b/i,
];

export const looksPrivate = (note: StoredNote) =>
	PRIVATE.some((pattern) => pattern.test(`${note.description}\n${note.body}`));

export async function shareNotes(input: {
	notes: NotesStore;
	names: string[];
	shared: SharedNotes;
	approvedOutside?: boolean;
}): Promise<{ shared: string[]; keptBack: number; needsApproval: string[] }> {
	const result = { shared: [] as string[], keptBack: 0, needsApproval: [] as string[] };
	for (const name of input.names) {
		const note = await input.notes.get(name);
		if (!note || note.letGo) continue;
		if (looksPrivate(note)) {
			result.keptBack++;
			continue;
		}
		if (note.outside && !input.approvedOutside) {
			result.needsApproval.push(name);
			continue;
		}
		await input.shared.put({ name: note.name, description: note.description, body: note.body, type: note.type });
		result.shared.push(name);
	}
	return result;
}
