import { hmacHex, sameSignature } from "@bots/core/auth";
import {
	type ChannelDelivery,
	type ChannelLink,
	type ChannelOutbound,
	type ChannelSender,
	type ChatAppMessage,
	type InboundAttachment,
	splitMarkdown,
} from "@bots/core/channels";

export interface WhatsAppConfig {
	accessToken: string;
	phoneNumberId: string;
	appSecret: string;
	verifyToken: string;
	apiUrl?: string;
}

const LIMIT = 4_096;

type Media = { id: string; mime_type?: string; caption?: string };

type Delivery = {
	entry?: {
		changes?: {
			value?: {
				messages?: {
					from: string;
					id: string;
					type: string;
					text?: { body?: string };
					audio?: Media & { voice?: boolean };
					image?: Media;
					document?: Media & { filename?: string };
					video?: Media;
				}[];
				contacts?: { wa_id: string; profile?: { name?: string } }[];
			};
		}[];
	}[];
};

export function toWhatsApp(markdown: string): string {
	return markdown
		.replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)")
		.replace(/\*\*([^*]+)\*\*/g, "*$1*")
		.replace(/__([^_]+)__/g, "*$1*")
		.replace(/~~([^~]+)~~/g, "~$1~")
		.replace(/^#{1,6}\s+(.+)$/gm, "*$1*")
		.replace(/^\s*[-*]\s+/gm, "• ");
}

export function whatsapp(config: WhatsAppConfig) {
	const graph = config.apiUrl ?? "https://graph.facebook.com/v21.0";
	const api = `${graph}/${config.phoneNumberId}/messages`;
	const send = (to: string, body: Record<string, unknown>) =>
		fetch(api, {
			method: "POST",
			headers: { authorization: `Bearer ${config.accessToken}`, "content-type": "application/json" },
			body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to, ...body }),
		});

	const sender: ChannelSender = {
		async send(link: ChannelLink, message: ChannelOutbound): Promise<ChannelDelivery> {
			let first: string | undefined;
			for (const [index, piece] of (message.text.trim() ? splitMarkdown(message.text, LIMIT - 200) : []).entries()) {
				const response = await send(link.externalChat, {
					type: "text",
					text: { body: toWhatsApp(piece).slice(0, LIMIT), preview_url: true },
					...(index === 0 && message.replyTo ? { context: { message_id: message.replyTo } } : {}),
				});
				if (!response.ok) {
					const error = ((await response.json().catch(() => ({}))) as { error?: { code?: number; message?: string } })
						.error;
					return {
						ok: false,
						error:
							error?.code === 131047
								? "WhatsApp only lets the bot answer within 24 hours of your last message"
								: `WhatsApp answered ${response.status}${error?.message ? `: ${error.message}` : ""}`,
						retryable: response.status >= 500 || response.status === 429,
					};
				}
				first ??= ((await response.json()) as { messages?: { id?: string }[] }).messages?.[0]?.id;
			}
			for (const image of message.images ?? [])
				await send(link.externalChat, { type: "text", text: { body: image.fallback.slice(0, LIMIT) } }).catch(
					() => undefined,
				);
			let missed = 0;
			for (const audio of message.audio ?? []) {
				const form = new FormData();
				form.set("messaging_product", "whatsapp");
				form.set("type", audio.mime);
				form.set("file", new Blob([audio.bytes as BlobPart], { type: audio.mime }), audio.name);
				const uploaded = await fetch(`${graph}/${config.phoneNumberId}/media`, {
					method: "POST",
					headers: { authorization: `Bearer ${config.accessToken}` },
					body: form,
				}).catch(() => undefined);
				const id = uploaded?.ok ? ((await uploaded.json()) as { id?: string }).id : undefined;
				const sent = id
					? await send(link.externalChat, { type: "audio", audio: { id } }).catch(() => undefined)
					: undefined;
				if (sent?.ok) continue;
				const said = await send(link.externalChat, {
					type: "text",
					text: { body: audio.fallback.slice(0, LIMIT) },
				}).catch(() => undefined);
				if (!said?.ok) missed++;
			}
			if (missed && !message.text.trim() && !message.images?.length)
				return { ok: false, error: "the voice note did not get through", retryable: true };
			return { ok: true, ...(first ? { messageId: first } : {}) };
		},
	};

	const mediaFile = (type: string, media: Media & { filename?: string; voice?: boolean }): InboundAttachment => {
		const mime = media.mime_type?.split(";")[0]?.trim() || "application/octet-stream";
		const extension = mime.split("/")[1] ?? "bin";
		return {
			name:
				media.filename ??
				(type === "audio" && media.voice ? `Voice note.${extension}` : `WhatsApp ${type}.${extension}`),
			mime,
			...(type === "audio" && media.voice ? { voice: true } : {}),
			load: async () => {
				const auth = { authorization: `Bearer ${config.accessToken}` };
				const found = (await (
					await fetch(`${graph}/${encodeURIComponent(media.id)}`, {
						headers: auth,
						signal: AbortSignal.timeout(15_000),
					})
				).json()) as { url?: string };
				if (!found.url) throw new Error("WhatsApp did not give the file");
				const response = await fetch(found.url, { headers: auth, signal: AbortSignal.timeout(60_000) });
				if (!response.ok) throw new Error(`WhatsApp answered ${response.status}`);
				return new Uint8Array(await response.arrayBuffer());
			},
		};
	};

	return {
		sender,
		notice: async (externalChat: string, text: string) => {
			await send(externalChat, { type: "text", text: { body: text.slice(0, LIMIT) } });
		},
		challenge(query: URLSearchParams): string | undefined {
			return query.get("hub.mode") === "subscribe" && query.get("hub.verify_token") === config.verifyToken
				? (query.get("hub.challenge") ?? undefined)
				: undefined;
		},
		async verify(request: Request): Promise<ChatAppMessage[] | undefined> {
			const raw = await request.text();
			const signature = (request.headers.get("x-hub-signature-256") ?? "").replace(/^sha256=/, "");
			if (!signature || !sameSignature(signature, await hmacHex(config.appSecret, raw))) return undefined;
			const delivery = JSON.parse(raw) as Delivery;
			const messages: ChatAppMessage[] = [];
			for (const entry of delivery.entry ?? [])
				for (const change of entry.changes ?? [])
					for (const message of change.value?.messages ?? []) {
						const media =
							message.type === "audio" ||
							message.type === "image" ||
							message.type === "document" ||
							message.type === "video"
								? message[message.type]
								: undefined;
						const text = message.text?.body ?? media?.caption ?? "";
						if (!text && !media) continue;
						messages.push({
							channel: "whatsapp",
							externalChat: message.from,
							externalUser: message.from,
							text,
							...(media ? { attachments: [mediaFile(message.type, media)] } : {}),
							messageId: message.id,
							group: false,
							directChat: message.from,
						});
					}
			return messages;
		},
	};
}

export type WhatsApp = ReturnType<typeof whatsapp>;
