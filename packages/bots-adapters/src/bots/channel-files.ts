// Files a chat app message carries (a voice note, a picture, a document): kept in the bot's library as attachments, as
// the files the owner attaches in the app are, and each voice note transcribed with the owner's own AI key, so the bot
// reads what was said. An audio file sent as a file is only kept: transcribing a long recording is the owner's call,
// through the bot's meetings tool. Nothing is fetched from the chat app before the message reached a bot that answers.
import type { UserInput } from "@knightcode/durable";
import { type FileStore, putFile } from "@knightcode/bots-core/files";
import type { ChannelLink, InboundAttachment } from "@knightcode/bots-core/channels";

/** A chat message keeps at most this many files, each at most this large (Telegram's own download limit). */
export const CHANNEL_FILES_MAX = 10;
export const CHANNEL_FILE_MAX = 20 * 1024 * 1024;

export interface ChannelFilesConfig {
	files: FileStore;
	/** A kept voice note's words, with the owner's own AI key; throws with a sentence the bot can pass on. */
	transcribe(accountId: string, fileId: string): Promise<string>;
	/** The owner's words with their kept files, as the model reads them (pictures as pictures, other files opened). */
	content(accountId: string, botId: string, text: string, fileIds: readonly string[]): Promise<UserInput>;
}

/** What a message's files became: the words heard in its voice notes, the files kept, and why any were not. */
export interface ReceivedFiles {
	/** Lines for the message's text: each voice note's transcript, or why it has none, and each file not kept. */
	heard: string[];
	/** Files kept in the bot's library, other than voice notes (whose words are in `heard`). */
	kept: { id: string; name: string }[];
}

/** Keeps `attachments` as the bot's library files and transcribes the voice notes among them. */
export async function receiveChannelFiles(
	config: ChannelFilesConfig,
	link: Pick<ChannelLink, "accountId" | "botId">,
	attachments: readonly InboundAttachment[],
): Promise<ReceivedFiles> {
	const received: ReceivedFiles = { heard: [], kept: [] };
	for (const [index, attachment] of attachments.entries()) {
		const what = attachment.voice ? "A voice note" : attachment.name;
		if (index >= CHANNEL_FILES_MAX) {
			received.heard.push(`(${what} was not kept: a message keeps at most ${CHANNEL_FILES_MAX} files.)`);
			continue;
		}
		if ((attachment.size ?? 0) > CHANNEL_FILE_MAX) {
			received.heard.push(`(${what} was not kept: files go up to 20 MB.)`);
			continue;
		}
		const bytes = await attachment.load(link.accountId).catch(() => undefined);
		if (!bytes?.byteLength || bytes.byteLength > CHANNEL_FILE_MAX) {
			received.heard.push(
				bytes?.byteLength
					? `(${what} was not kept: files go up to 20 MB.)`
					: `(${what} could not be fetched from the chat app.)`,
			);
			continue;
		}
		const ref = await putFile(
			config.files,
			link.accountId,
			{ name: attachment.name, kind: "attachment", botId: link.botId, mime: attachment.mime },
			bytes,
		);
		if (!attachment.voice) {
			received.kept.push({ id: ref.id, name: ref.name });
			continue;
		}
		const words = await config.transcribe(link.accountId, ref.id).then(
			(text) => ({ text }),
			(error: unknown) => ({ error: error instanceof Error ? error.message : String(error) }),
		);
		received.heard.push(
			"text" in words
				? words.text
					? `(Voice note, library file ${ref.id}, transcribed:)\n${words.text}`
					: `(A voice note, library file ${ref.id}, with no words in it.)`
				: `(A voice note, library file ${ref.id}, that could not be transcribed: ${words.error}.)`,
		);
	}
	return received;
}
