// iMessage, through a BlueBubbles server on the owner's own Mac (an Apple ID signed in to Messages there, ideally one
// kept for the bots). Settings, Chat apps keeps the server's address and password with the account's credentials and
// registers a webhook carrying a secret only this account knows; messages to that Apple ID arrive there, and replies
// go out through the same server. Its chats belong to the account alone: `<account>/<chat guid>`.
import { randomToken, sha256 } from "@knightcode/bots-core/auth";
import {
	type ChannelDelivery,
	type ChannelLink,
	type ChannelOutbound,
	type ChannelSender,
	type ChatAppMessage,
	type InboundAttachment,
	splitMarkdown,
	toPlainText,
} from "@knightcode/bots-core/channels";
import type { CredentialStore } from "@knightcode/ai";

/** What an account keeps (sealed, as `imessage`). */
export interface IMessageServer {
	url: string;
	password: string;
	/** The webhook's secret, as its SHA-256. */
	hookHash: string;
}

const LIMIT = 10_000;
const KEY = "imessage";

type BlueBubblesEvent = {
	type?: string;
	data?: {
		guid?: string;
		text?: string;
		isFromMe?: boolean;
		handle?: { address?: string } | null;
		chats?: { guid: string; displayName?: string; style?: number }[];
		attachments?: { guid: string; transferName?: string; mimeType?: string | null; totalBytes?: number }[];
		/** Set on a voice message recorded in Messages. */
		isAudioMessage?: boolean;
	};
};

/** The server's address with its password, for one API path. */
const endpoint = (server: { url: string; password: string }, path: string) => {
	const url = new URL(`${server.url.replace(/\/$/, "")}/api/v1/${path}`);
	url.searchParams.set("password", server.password);
	return url.href;
};

export function imessage(edges: {
	credentials(accountId: string): CredentialStore;
	appOrigin: string;
	fetch?: typeof fetch;
}) {
	const call = edges.fetch ?? fetch;
	// Kept as a key-type credential whose key is the server's settings, sealed like every other credential.
	const serverOf = async (accountId: string): Promise<IMessageServer | undefined> => {
		const stored = (await edges.credentials(accountId).read(KEY)) as { key?: string } | undefined;
		return stored?.key ? (JSON.parse(stored.key) as IMessageServer) : undefined;
	};

	const sendText = async (accountId: string, chatGuid: string, text: string) => {
		const server = await serverOf(accountId);
		if (!server) throw new Error("iMessage is not set up");
		return call(endpoint(server, "message/text"), {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ chatGuid, tempGuid: `kc-${crypto.randomUUID()}`, message: text, method: "apple-script" }),
		});
	};
	const guidOf = (externalChat: string) => externalChat.slice(externalChat.indexOf("/") + 1);

	const sender: ChannelSender = {
		async send(link: ChannelLink, message: ChannelOutbound): Promise<ChannelDelivery> {
			try {
				for (const piece of message.text.trim() ? splitMarkdown(message.text, LIMIT) : []) {
					const response = await sendText(link.accountId, guidOf(link.externalChat), toPlainText(piece));
					if (!response.ok)
						return {
							ok: false,
							error: `The iMessage server answered ${response.status}`,
							retryable: response.status >= 500,
						};
				}
				for (const image of message.images ?? [])
					await sendText(link.accountId, guidOf(link.externalChat), image.fallback).catch(() => undefined);
				let missed = 0;
				for (const audio of message.audio ?? []) {
					const said = await sendText(link.accountId, guidOf(link.externalChat), audio.fallback).catch(() => undefined);
					if (!said?.ok) missed++;
				}
				if (missed && !message.text.trim() && !message.images?.length)
					return { ok: false, error: "the voice note did not get through", retryable: true };
				return { ok: true };
			} catch (error) {
				return { ok: false, error: error instanceof Error ? error.message : String(error), retryable: true };
			}
		},
	};

	return {
		sender,
		notice: async (externalChat: string, text: string) => {
			const accountId = externalChat.slice(0, externalChat.indexOf("/"));
			await sendText(accountId, guidOf(externalChat), text);
		},
		/**
		 * Keeps the account's server after checking it answers, and registers the webhook messages arrive at. The
		 * webhook's address, which holds its secret.
		 */
		async connect(accountId: string, input: { url: string; password: string }): Promise<{ webhookUrl: string }> {
			const url = new URL(input.url.trim());
			if (url.protocol !== "https:" && url.protocol !== "http:")
				throw new Error("Give the server's address, such as https://your-mac.example.com.");
			const server = { url: url.href.replace(/\/$/, ""), password: input.password };
			const ping = await call(endpoint(server, "ping"), { signal: AbortSignal.timeout(15_000) }).catch(() => undefined);
			if (!ping?.ok)
				throw new Error(
					ping?.status === 401 ? "The server refused that password." : "The server did not answer at that address.",
				);
			const secret = randomToken(24);
			const webhookUrl = `${edges.appOrigin}/hooks/imessage/${accountId}/${secret}`;
			const registered = await call(endpoint(server, "webhook"), {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ url: webhookUrl, events: ["new-message"] }),
			}).catch(() => undefined);
			if (!registered?.ok)
				throw new Error("The server would not take the webhook. Add it in BlueBubbles' settings by hand.");
			const kept: IMessageServer = { ...server, hookHash: await sha256(secret) };
			await edges.credentials(accountId).modify(KEY, async () => ({ type: "api_key", key: JSON.stringify(kept) }));
			return { webhookUrl };
		},
		/** Forgets the account's server. */
		disconnect: (accountId: string) => edges.credentials(accountId).delete(KEY),
		/** Whether the account has a server, and its address. */
		status: async (accountId: string) => {
			const server = await serverOf(accountId);
			return server ? { url: server.url } : undefined;
		},
		/** The messages a genuine delivery for `accountId` carries; undefined when the secret is wrong (trust boundary). */
		async verify(accountId: string, secret: string, request: Request): Promise<ChatAppMessage[] | undefined> {
			const server = await serverOf(accountId).catch(() => undefined);
			if (!server || server.hookHash !== (await sha256(secret))) return undefined;
			const event = (await request.json().catch(() => ({}))) as BlueBubblesEvent;
			const data = event.data;
			// The server sends each file's details; the file itself is read from it when the bot takes the message.
			const files = (data?.attachments ?? []).map((attachment): InboundAttachment => ({
				name: attachment.transferName ?? "iMessage file",
				mime: attachment.mimeType ?? "application/octet-stream",
				...(attachment.totalBytes ? { size: attachment.totalBytes } : {}),
				...(data?.isAudioMessage || /^Audio Message/i.test(attachment.transferName ?? "") ? { voice: true } : {}),
				load: async () => {
					const response = await call(endpoint(server, `attachment/${encodeURIComponent(attachment.guid)}/download`), {
						signal: AbortSignal.timeout(60_000),
					});
					if (!response.ok) throw new Error(`The iMessage server answered ${response.status}`);
					return new Uint8Array(await response.arrayBuffer());
				},
			}));
			const text = data?.text?.replace(/\ufffc/g, "").trim() ?? "";
			if (event.type !== "new-message" || (!text && !files.length) || data?.isFromMe || !data?.handle?.address)
				return [];
			const chat = data.chats?.[0];
			if (!chat) return [];
			// Style 43 is a group; anything else is a one-to-one chat.
			const group = chat.style === 43;
			const service = chat.guid.split(";")[0] ?? "iMessage";
			return [
				{
					channel: "imessage",
					externalChat: `${accountId}/${chat.guid}`,
					externalUser: data.handle.address,
					text,
					...(files.length ? { attachments: files } : {}),
					...(data.guid ? { messageId: data.guid } : {}),
					group,
					directChat: `${accountId}/${service};-;${data.handle.address}`,
					// iMessage has no mentions: in a group, "@" anywhere is taken as calling the bot.
					...(group ? { mentioned: text.includes("@"), ...(chat.displayName ? { title: chat.displayName } : {}) } : {}),
				},
			];
		},
	};
}

export type IMessage = ReturnType<typeof imessage>;
