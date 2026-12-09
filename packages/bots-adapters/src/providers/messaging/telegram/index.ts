// Telegram: one KnightCode Bots Telegram bot for everyone. Its webhook carries the secret token set when the webhook
// was registered; a chat is linked to a user's bot with a code from Settings, then its messages reach that bot's thread
// and the bot's replies go back to it.
import { safeEqual } from "@knightcode/bots-core/auth";
import {
	type ChannelDelivery,
	type ChannelLink,
	type ChannelOutbound,
	type ChannelSender,
	type InboundAttachment,
	type InboundMessage,
	splitMarkdown,
	toTelegramHtml,
} from "@knightcode/bots-core/channels";

/** The bot's token (TELEGRAM_BOT_TOKEN), the webhook's secret (TELEGRAM_WEBHOOK_SECRET), and in tests the emulator. */
export interface TelegramConfig {
	token: string;
	webhookSecret: string;
	apiUrl?: string;
}

const LIMIT = 4_096;
/** Markdown per message: HTML tags and escapes make the sent text longer than the Markdown. */
const MARKDOWN_LIMIT = 3_500;

type Entity = { type: string; offset: number; length: number };
type TelegramFile = { file_id: string; file_size?: number; file_name?: string; mime_type?: string };
type Message = {
	message_id: number;
	chat: { id: number; type: string; title?: string };
	from?: { id: number };
	text?: string;
	entities?: Entity[];
	/** A file's own words, and their mentions. */
	caption?: string;
	caption_entities?: Entity[];
	voice?: TelegramFile;
	audio?: TelegramFile;
	/** The same picture in several sizes, smallest first. */
	photo?: (TelegramFile & { width: number; height: number })[];
	document?: TelegramFile;
	reply_to_message?: { from?: { id: number } };
};
type Update = { message?: Message };

/** Telegram over `config`: reading its webhook, sending to chats, and notices outside a bot's thread. */
export function telegram(config: TelegramConfig) {
	const api = (method: string) => `${config.apiUrl ?? "https://api.telegram.org"}/bot${config.token}/${method}`;
	let username: Promise<string | undefined> | undefined;

	/** A group message meant for the bot: it names the bot (`@bot`, `/command@bot`) or replies to one of its messages. */
	const addressed = async (message: Message): Promise<boolean> => {
		if (message.reply_to_message?.from && String(message.reply_to_message.from.id) === config.token.split(":")[0])
			return true;
		const name = await (username ??= fetch(api("getMe"))
			.then(async (response) =>
				((await response.json()) as { result?: { username?: string } }).result?.username?.toLowerCase(),
			)
			.catch(() => undefined));
		if (!name) username = undefined;
		const words = message.text ?? message.caption ?? "";
		return (message.entities ?? message.caption_entities ?? []).some(
			(entity) =>
				(entity.type === "mention" || entity.type === "bot_command") &&
				words
					.slice(entity.offset, entity.offset + entity.length)
					.toLowerCase()
					.endsWith(`@${name}`),
		);
	};

	/** A file of the message, fetched from Telegram only when the bot it reached keeps it. */
	const attachment = (file: TelegramFile, name: string, mime: string, voice?: boolean): InboundAttachment => ({
		name,
		mime,
		...(file.file_size ? { size: file.file_size } : {}),
		...(voice ? { voice } : {}),
		load: async () => {
			const found = (await (
				await fetch(api(`getFile?file_id=${encodeURIComponent(file.file_id)}`), { signal: AbortSignal.timeout(15_000) })
			).json()) as { ok?: boolean; result?: { file_path?: string } };
			if (!found.ok || !found.result?.file_path) throw new Error("Telegram did not give the file");
			const response = await fetch(
				`${config.apiUrl ?? "https://api.telegram.org"}/file/bot${config.token}/${found.result.file_path}`,
				{ signal: AbortSignal.timeout(60_000) },
			);
			if (!response.ok) throw new Error(`Telegram answered ${response.status}`);
			return new Uint8Array(await response.arrayBuffer());
		},
	});

	/** The voice note, audio, picture and document a message carries. */
	const attachments = (message: Message): InboundAttachment[] => {
		const files: InboundAttachment[] = [];
		if (message.voice)
			files.push(attachment(message.voice, "Voice note.ogg", message.voice.mime_type ?? "audio/ogg", true));
		if (message.audio)
			files.push(
				attachment(message.audio, message.audio.file_name ?? "Audio.mp3", message.audio.mime_type ?? "audio/mpeg"),
			);
		const photo = message.photo?.at(-1);
		if (photo) files.push(attachment(photo, `Photo ${message.message_id}.jpg`, "image/jpeg"));
		if (message.document)
			files.push(
				attachment(
					message.document,
					message.document.file_name ?? "File",
					message.document.mime_type ?? "application/octet-stream",
				),
			);
		return files;
	};

	const sender: ChannelSender = {
		async send(link: ChannelLink, message: ChannelOutbound): Promise<ChannelDelivery> {
			let first: string | undefined;
			// A reply that is only a picture has no text to send first.
			// In order, one message at a time; each piece is whole Markdown, so its formatting and links survive the split.
			for (const [index, piece] of (message.text.trim() ? splitMarkdown(message.text, MARKDOWN_LIMIT) : []).entries()) {
				const sendPiece = (html: boolean) =>
					fetch(api("sendMessage"), {
						method: "POST",
						headers: { "content-type": "application/json" },
						body: JSON.stringify({
							chat_id: link.externalChat,
							text: html ? toTelegramHtml(piece) : piece.slice(0, LIMIT),
							...(html ? { parse_mode: "HTML" } : {}),
							...(index === 0 && message.replyTo
								? { reply_parameters: { message_id: Number(message.replyTo), allow_sending_without_reply: true } }
								: {}),
						}),
					});
				let response = await sendPiece(true);
				// Markup Telegram cannot parse: the same words, plain.
				if (response.status === 400) response = await sendPiece(false);
				if (!response.ok)
					return {
						ok: false,
						error: `Telegram answered ${response.status}`,
						retryable: response.status >= 500 || response.status === 429,
					};
				first ??= String(((await response.json()) as { result?: { message_id?: number } }).result?.message_id ?? "");
			}
			for (const image of message.images ?? []) {
				const form = new FormData();
				form.set("chat_id", link.externalChat);
				form.set("caption", image.alt.slice(0, 1_000));
				form.set("photo", new Blob([image.png as BlobPart], { type: "image/png" }), image.name);
				const sent = await fetch(api("sendPhoto"), { method: "POST", body: form }).catch(() => undefined);
				if (sent?.ok) {
					first ??= String(((await sent.json()) as { result?: { message_id?: number } }).result?.message_id ?? "");
					continue;
				}
				// The picture did not go: its data goes as text instead.
				await notice(link.externalChat, image.fallback.slice(0, LIMIT)).catch(() => undefined);
			}
			// A voice note plays as one (Telegram takes MP3 as a voice message); one that cannot go is said in words.
			let missed = 0;
			for (const audio of message.audio ?? []) {
				const form = new FormData();
				form.set("chat_id", link.externalChat);
				form.set("voice", new Blob([audio.bytes as BlobPart], { type: audio.mime }), audio.name);
				const sent = await fetch(api("sendVoice"), { method: "POST", body: form }).catch(() => undefined);
				if (sent?.ok) {
					first ??= String(((await sent.json()) as { result?: { message_id?: number } }).result?.message_id ?? "");
					continue;
				}
				const said = await notice(link.externalChat, audio.fallback.slice(0, LIMIT)).catch(() => undefined);
				if (!said?.ok) missed++;
			}
			if (missed && !message.text.trim() && !message.images?.length)
				return { ok: false, error: "the voice note did not get through", retryable: true };
			return { ok: true, ...(first ? { messageId: first } : {}) };
		},
	};

	/** Tells a chat something outside a bot's thread (link confirmations, "send your code"). */
	const notice = async (chatId: string, text: string): Promise<Response> =>
		fetch(api("sendMessage"), {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ chat_id: chatId, text }),
		});

	return {
		sender,
		notice,
		/** The messages a genuine webhook request carries; undefined when it is not genuine (trust boundary: the webhook). */
		async verify(request: Request): Promise<InboundMessage[] | undefined> {
			if (!(await safeEqual(request.headers.get("x-telegram-bot-api-secret-token") ?? "", config.webhookSecret)))
				return undefined;
			const update = (await request.json().catch(() => ({}))) as Update;
			const message = update.message;
			if (!message?.from) return [];
			const files = attachments(message);
			const text = message.text ?? message.caption ?? "";
			if (!text && !files.length) return [];
			return [
				{
					channel: "telegram",
					externalChat: String(message.chat.id),
					externalUser: String(message.from.id),
					text,
					...(files.length ? { attachments: files } : {}),
					messageId: String(message.message_id),
					...(message.chat.type === "private"
						? {}
						: { mentioned: await addressed(message), ...(message.chat.title ? { title: message.chat.title } : {}) }),
				},
			];
		},
	};
}

export type Telegram = ReturnType<typeof telegram>;
