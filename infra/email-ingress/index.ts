// (core/src/channels/mail.ts) checks: HMAC-SHA256 hex of `<timestamp>.<body>` with INBOUND_MAIL_SECRET. Mail to

interface Env {
	HOOK_URL: string;
	INBOUND_MAIL_SECRET: string;
	MAIL_DOMAIN: string;
}

interface ForwardableEmailMessage {
	readonly from: string;
	readonly to: string;
	readonly raw: ReadableStream<Uint8Array>;
	setReject(reason: string): void;
}

const MAX_BYTES = 25 * 1024 * 1024;

async function hmacHex(secret: string, message: string): Promise<string> {
	const key = await crypto.subtle.importKey(
		"raw",
		new TextEncoder().encode(secret),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign"],
	);
	const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message)));
	return [...signature].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export default {
	async email(message: ForwardableEmailMessage, env: Env): Promise<void> {
		if (!message.to.toLowerCase().endsWith(`@${env.MAIL_DOMAIN.toLowerCase()}`)) {
			message.setReject("Unknown address");
			return;
		}
		const raw = new TextDecoder().decode(await new Response(message.raw).arrayBuffer()).slice(0, MAX_BYTES);
		const body = JSON.stringify({ from: message.from, to: message.to, raw });
		const timestamp = String(Math.floor(Date.now() / 1000));
		const response = await fetch(env.HOOK_URL, {
			method: "POST",
			headers: {
				"content-type": "application/json",
				"x-mail-timestamp": timestamp,
				"x-mail-signature": await hmacHex(env.INBOUND_MAIL_SECRET, `${timestamp}.${body}`),
			},
			body,
		});
		// A refused delivery is retried by the sending server (a thrown error is a temporary failure); an address no
		// bot has is not.
		if (!response.ok) throw new Error(`hook answered ${response.status}`);
		if (!((await response.json()) as { delivered?: boolean }).delivered) message.setReject("Unknown address");
	},
};
