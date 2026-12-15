import { sameSignature } from "@heygofer/core/auth";
import type { ChatAppMessage } from "@heygofer/core/channels";

export const PHOTON_API = "https://api.photon.codes/v1";
export const PHOTON_CHAT = "photon:";
const VERSION = "2026-07-01";

export interface PhotonProject {
	projectId: string;
	apiKey: string;
	signingSecret: string;
	agentId?: string;
}

type PhotonEvent = {
	type?: string;
	data?: PhotonMessage & { object?: PhotonMessage };
};

type PhotonMessage = {
	id?: string;
	space?: { id?: string };
	sentBy?: { handle?: string; kind?: string };
	receivedBy?: { id?: string };
	content?: { type?: string; text?: string };
};

export function photon(call: typeof fetch, base = PHOTON_API) {
	const request = (project: Pick<PhotonProject, "projectId" | "apiKey">, path: string, body: unknown) =>
		call(`${base}/projects/${encodeURIComponent(project.projectId)}${path}`, {
			method: "POST",
			headers: {
				authorization: `Bearer ${project.apiKey}`,
				"content-type": "application/json",
				"photon-version": VERSION,
			},
			body: JSON.stringify(body),
			signal: AbortSignal.timeout(15_000),
		});
	return {
		async addWebhook(project: Pick<PhotonProject, "projectId" | "apiKey">, url: string): Promise<string> {
			const response = await request(project, "/webhooks/destinations", {
				apiVersion: VERSION,
				enabledEvents: ["message.received"],
				name: "HeyGofer",
				url,
			}).catch(() => undefined);
			if (response?.status === 401 || response?.status === 403)
				throw new Error("Photon refused that project ID and key.");
			const body = (await response?.json().catch(() => ({}))) as { signingSecret?: string } | undefined;
			if (!response?.ok || !body?.signingSecret)
				throw new Error(`Photon would not add the webhook${response ? ` (${response.status})` : ""}.`);
			return body.signingSecret;
		},
		send(project: PhotonProject, spaceId: string, content: Record<string, unknown>, parentMessageId?: string) {
			if (!project.agentId) throw new Error("Text your Photon number once first, so HeyGofer learns its line.");
			return request(project, "/messages", {
				spaceId,
				senderId: project.agentId,
				content,
				...(parentMessageId ? { parentMessageId } : {}),
			});
		},
	};
}

export async function photonSigned(secret: string, headers: Headers, body: string, now = Date.now()): Promise<boolean> {
	const id = headers.get("webhook-id");
	const timestamp = headers.get("webhook-timestamp");
	const signatures = headers.get("webhook-signature");
	if (!id || !timestamp || !signatures || Math.abs(now / 1000 - Number(timestamp)) > 300) return false;
	const key = await crypto.subtle.importKey(
		"raw",
		Uint8Array.from(atob(secret.replace(/^whsec_/, "")), (char) => char.charCodeAt(0)),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign"],
	);
	const signed = new Uint8Array(
		await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${timestamp}.${body}`)),
	);
	const expected = btoa(String.fromCharCode(...signed));
	return signatures.split(" ").some((one) => {
		const [version, signature] = one.split(",");
		return version === "v1" && signature !== undefined && sameSignature(signature, expected);
	});
}

export function photonInbound(accountId: string, body: string): { messages: ChatAppMessage[]; agentId?: string } {
	let event: PhotonEvent;
	try {
		event = JSON.parse(body) as PhotonEvent;
	} catch {
		return { messages: [] };
	}
	const message = event.data?.object ?? event.data;
	const text = message?.content?.type === "text" ? (message.content.text?.trim() ?? "") : "";
	const handle = message?.sentBy?.handle;
	if (event.type !== "message.received" || !text || message?.sentBy?.kind === "agent" || !handle || !message.space?.id)
		return { messages: [] };
	const chat = `${accountId}/${PHOTON_CHAT}${message.space.id}`;
	return {
		messages: [
			{
				channel: "imessage",
				externalChat: chat,
				externalUser: handle,
				text,
				...(message.id ? { messageId: message.id } : {}),
				group: false,
				directChat: chat,
			},
		],
		...(message.receivedBy?.id ? { agentId: message.receivedBy.id } : {}),
	};
}
