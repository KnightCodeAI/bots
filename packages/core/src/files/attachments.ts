import type { UserInput } from "@knightcode/durable";
import { type AttachedFile, withAttachments } from "../threads/reply-context.ts";
import { type FileStore, getFile } from "./files.ts";
import { isTextFile } from "./read-file.ts";

const ATTACHED_TEXT_MAX = 100_000;

export async function withAttachedFiles(
	store: FileStore,
	accountId: string,
	text: string,
	ids: readonly string[],
	seesImages: boolean,
	toComputer?: (files: readonly { id: string; name: string }[]) => Promise<ReadonlyMap<string, string>>,
): Promise<UserInput> {
	const files: AttachedFile[] = [];
	const texts: { name: string; text: string }[] = [];
	const images: { type: "image"; data: string; mimeType: string }[] = [];
	const unread: { id: string; name: string; mime: string; size: number }[] = [];
	for (const id of ids.slice(0, 10)) {
		const file = await getFile(store, accountId, id);
		if (!file || file.ref.kind !== "attachment") continue;
		const { ref, body } = file;
		files.push({
			id: ref.id,
			name: ref.name,
			size: ref.size,
			mime: ref.mime,
			kind: "attachment",
			createdAt: ref.createdAt,
		});
		if (ref.mime.startsWith("image/")) {
			if (seesImages) images.push({ type: "image", data: toBase64(body), mimeType: ref.mime });
			else texts.push({ name: ref.name, text: "(An image: the model this bot runs on cannot see images.)" });
		} else if (isTextFile(ref.mime) && body.length <= ATTACHED_TEXT_MAX) {
			texts.push({ name: ref.name, text: new TextDecoder().decode(body) });
		} else unread.push({ id: ref.id, name: ref.name, mime: ref.mime, size: ref.size });
	}
	const placed =
		unread.length && toComputer ? await toComputer(unread).catch(() => new Map<string, string>()) : new Map();
	for (const file of unread) {
		const path = placed.get(file.id);
		texts.push({
			name: file.name,
			text: path
				? `(${file.mime}, ${file.size} bytes: on your computer at ${path}. Open it with your tools, such as bash.)`
				: isTextFile(file.mime)
					? `(${file.mime}, ${file.size} bytes, too long to show here: read it with read_file, file ${file.id}, using tail for its last lines, grep for the lines with a word, or offset to page through it. Load read_file with tool_search first.)`
					: `(${file.mime}, ${file.size} bytes: its contents cannot be read here.)`,
		});
	}
	const withFiles = withAttachments(text, files, texts);
	return images.length ? [{ type: "text", text: withFiles }, ...images] : withFiles;
}

function toBase64(bytes: Uint8Array): string {
	let binary = "";
	for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	return btoa(binary);
}
