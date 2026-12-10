import type { NotesStore } from "./notes.ts";
import type { OpenWork } from "./open-work.ts";

export const INDEX_MAX_LINES = 200;

export async function memoryText(notes: NotesStore, openWork: OpenWork): Promise<string | undefined> {
	const lines = (await notes.indexText()).split("\n").filter(Boolean);
	const shown = lines.slice(0, INDEX_MAX_LINES);
	const more = lines.length - shown.length;
	const work = (await openWork.list()).filter((item) => !item.done);
	const parts: string[] = [];
	if (shown.length > 0)
		parts.push(
			`Your notes (names and descriptions; relevant ones are recalled in full, and search finds the rest):\n${shown.join("\n")}${
				more > 0 ? `\n…and ${more} more` : ""
			}`,
		);
	if (work.length > 0)
		parts.push(`Open work, started and not finished:\n${work.map((item) => `- ${item.text}`).join("\n")}`);
	return parts.length > 0 ? parts.join("\n\n") : undefined;
}

export const SHARED_MAX_NOTES = 50;
const SHARED_MAX_CHARS = 400;

export function sharedText(notes: readonly { name: string; description: string; body: string }[]): string | undefined {
	if (notes.length === 0) return undefined;
	const lines = notes.slice(0, SHARED_MAX_NOTES).map((note) => {
		const body = note.body.replace(/\s+/g, " ").trim();
		return `- ${note.name}: ${note.description}${body ? ` — ${body.length > SHARED_MAX_CHARS ? `${body.slice(0, SHARED_MAX_CHARS)}…` : body}` : ""}`;
	});
	const more = notes.length - lines.length;
	return `Shared memory (notes the owner shared with all their bots; use them like your own notes):\n${lines.join("\n")}${more > 0 ? `\n…and ${more} more` : ""}`;
}
