import {
	type ChannelDelivery,
	type ChannelLink,
	type ChannelOutbound,
	type ChannelSender,
	type ChatAppMessage,
	chatAddress,
	type InboundAttachment,
	splitMarkdown,
	toStarMarks,
} from "@heygofer/core/channels";
import type { Database } from "@heygofer/ports";
import { bearerToken, cachedToken, verifyJwt } from "../../../channels/jwt.ts";
import { sendWhenFree } from "../../../network/send-when-free.ts";

export interface GoogleChatConfig {
	audiences: readonly string[];
	serviceAccount: { client_email: string; private_key: string; token_uri?: string };
	projectNumber?: string;
	jwksUrl?: string;
	googleJwksUrl?: string;
	apiUrl?: string;
	tokenUrl?: string;
}

const LIMIT = 4_000;
const CHAT_ISSUER = "chat@system.gserviceaccount.com";

type ChatEvent = {
	type?: string;
	message?: {
		name: string;
		text?: string;
		argumentText?: string;
		sender?: { name: string; type?: string };
		thread?: { name?: string };
		annotations?: { type: string; userMention?: { user?: { name?: string; type?: string } } }[];
		attachment?: {
			contentName?: string;
			contentType?: string;
			source?: string;
			attachmentDataRef?: { resourceName?: string };
		}[];
	};
	space?: { name: string; type?: string; spaceType?: string; displayName?: string; singleUserBotDm?: boolean };
	chat?: { messagePayload?: { message: ChatEvent["message"]; space: ChatEvent["space"] } };
};

async function signingKey(pem: string): Promise<CryptoKey> {
	const body = pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
	return crypto.subtle.importKey(
		"pkcs8",
		Buffer.from(body, "base64"),
		{ name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
		false,
		["sign"],
	);
}

export function googleChat(config: GoogleChatConfig, database: Database) {
	const api = config.apiUrl ?? "https://chat.googleapis.com/v1";
	const tokenUrl = config.tokenUrl ?? config.serviceAccount.token_uri ?? "https://oauth2.googleapis.com/token";
	const token = cachedToken(async () => {
		const now = Math.floor(Date.now() / 1000);
		const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
		const unsigned = `${part({ alg: "RS256", typ: "JWT" })}.${part({
			iss: config.serviceAccount.client_email,
			scope: "https://www.googleapis.com/auth/chat.bot",
			aud: tokenUrl,
			iat: now,
			exp: now + 3600,
		})}`;
		const signature = await crypto.subtle.sign(
			"RSASSA-PKCS1-v1_5",
			await signingKey(config.serviceAccount.private_key),
			new TextEncoder().encode(unsigned),
		);
		const response = await fetch(tokenUrl, {
			method: "POST",
			headers: { "content-type": "application/x-www-form-urlencoded" },
			body: new URLSearchParams({
				grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
				assertion: `${unsigned}.${Buffer.from(signature).toString("base64url")}`,
			}),
		});
		if (!response.ok) throw new Error(`Google sign-in answered ${response.status}`);
		const body = (await response.json()) as { access_token: string; expires_in: number };
		return { token: body.access_token, expiresIn: body.expires_in };
	});

	const spaceOf = async (externalChat: string) =>
		externalChat.startsWith("users/")
			? (await chatAddress<{ space: string }>(database, "googlechat", externalChat))?.space
			: externalChat;

	const post = async (externalChat: string, text: string) => {
		const space = await spaceOf(externalChat);
		if (!space) throw new Error("Google Chat has not been heard from in this chat yet");
		return sendWhenFree(`${api}/${space}/messages`, {
			method: "POST",
			headers: { authorization: `Bearer ${await token()}`, "content-type": "application/json" },
			body: JSON.stringify({ text }),
		});
	};

	const sender: ChannelSender = {
		async send(link: ChannelLink, message: ChannelOutbound): Promise<ChannelDelivery> {
			let first: string | undefined;
			try {
				for (const piece of message.text.trim() ? splitMarkdown(message.text, LIMIT - 96) : []) {
					const response = await post(link.externalChat, toStarMarks(piece).slice(0, LIMIT));
					if (!response.ok)
						return {
							ok: false,
							error: `Google Chat answered ${response.status}`,
							retryable: response.status >= 500 || response.status === 429,
						};
					first ??= ((await response.json().catch(() => ({}))) as { name?: string }).name;
				}
				for (const image of message.images ?? [])
					await post(link.externalChat, image.fallback.slice(0, LIMIT)).catch(() => undefined);
				let missed = 0;
				for (const audio of message.audio ?? []) {
					const said = await post(link.externalChat, audio.fallback.slice(0, LIMIT)).catch(() => undefined);
					if (!said?.ok) missed++;
				}
				if (missed && !message.text.trim() && !message.images?.length)
					return { ok: false, error: "the voice note did not get through", retryable: true };
			} catch (error) {
				return { ok: false, error: error instanceof Error ? error.message : String(error), retryable: true };
			}
			return { ok: true, ...(first ? { messageId: first } : {}) };
		},
	};

	return {
		sender,
		notice: async (externalChat: string, text: string) => {
			await post(externalChat, text);
		},
		async verify(request: Request): Promise<ChatAppMessage[] | undefined> {
			const signed = bearerToken(request.headers.get("authorization"));
			const chat = await verifyJwt(signed, {
				jwksUrl: config.jwksUrl ?? `https://www.googleapis.com/service_accounts/v1/jwk/${CHAT_ISSUER}`,
				issuers: [CHAT_ISSUER],
				audiences: config.audiences,
			});
			const addon =
				chat || !config.projectNumber
					? undefined
					: await verifyJwt(signed, {
							jwksUrl: config.googleJwksUrl ?? "https://www.googleapis.com/oauth2/v3/certs",
							issuers: ["https://accounts.google.com", "accounts.google.com"],
							audiences: config.audiences,
						});
			const addonOk =
				addon !== undefined &&
				addon.email === `service-${config.projectNumber}@gcp-sa-gsuiteaddons.iam.gserviceaccount.com` &&
				addon.email_verified !== false;
			if (!chat && !addonOk) return undefined;
			const event = (await request.json().catch(() => ({}))) as ChatEvent;
			const message = event.message ?? event.chat?.messagePayload?.message;
			const space = event.space ?? event.chat?.messagePayload?.space;
			if (!message?.sender || !space || message.sender.type === "BOT") return [];
			const text = (message.argumentText ?? message.text ?? "").trim();
			const files = (message.attachment ?? []).flatMap((attachment): InboundAttachment[] => {
				const resource = attachment.attachmentDataRef?.resourceName;
				if (!resource) return [];
				return [
					{
						name: attachment.contentName ?? "Google Chat file",
						mime: attachment.contentType ?? "application/octet-stream",
						load: async () => {
							const response = await fetch(`${api}/media/${resource}?alt=media`, {
								headers: { authorization: `Bearer ${await token()}` },
								signal: AbortSignal.timeout(60_000),
							});
							if (!response.ok) throw new Error(`Google Chat answered ${response.status}`);
							return new Uint8Array(await response.arrayBuffer());
						},
					},
				];
			});
			if (!text && !files.length) return [];
			const group = !(space.type === "DM" || space.spaceType === "DIRECT_MESSAGE" || space.singleUserBotDm);
			const person = message.sender.name;
			return [
				{
					channel: "googlechat",
					externalChat: group ? space.name : person,
					externalUser: person,
					text,
					...(files.length ? { attachments: files } : {}),
					messageId: message.name,
					group,
					directChat: person,
					// In a space the app is sent only messages that mention it.
					...(group
						? { mentioned: true, ...(space.displayName ? { title: space.displayName } : {}) }
						: { address: { space: space.name } }),
				},
			];
		},
	};
}

export type GoogleChat = ReturnType<typeof googleChat>;
