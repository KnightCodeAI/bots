import type { MailSender, OutgoingMail } from "@heygofer/ports";

export interface CloudflareMailConfig {
	accountId: string;
	apiToken: string;
	apiUrl?: string;
}

export function cloudflareMail(config: CloudflareMailConfig): MailSender {
	const url = `${config.apiUrl ?? "https://api.cloudflare.com/client/v4"}/accounts/${config.accountId}/email/sending/send`;
	return {
		async send(mail: OutgoingMail): Promise<{ messageId?: string }> {
			// The API gives each mail its own Message-ID and refuses one in `headers` (email.invalid); the threading
			// headers, In-Reply-To and References, go as given.
			const headers = Object.fromEntries(
				Object.entries(mail.headers ?? {}).filter(([name]) => name.toLowerCase() !== "message-id"),
			);
			const response = await fetch(url, {
				method: "POST",
				headers: { authorization: `Bearer ${config.apiToken}`, "content-type": "application/json" },
				body: JSON.stringify({
					from: mail.from,
					to: mail.to,
					// Reply-To goes as its own field: the API refuses it among `headers` (email.invalid, found live).
					...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
					subject: mail.subject,
					text: mail.text,
					...(Object.keys(headers).length ? { headers } : {}),
					...(mail.attachments?.length
						? {
								attachments: mail.attachments.map((file) => ({
									filename: file.filename,
									type: file.type,
									disposition: "attachment",
									content: Buffer.from(file.content).toString("base64"),
								})),
							}
						: {}),
				}),
				signal: AbortSignal.timeout(30_000),
			});
			if (!response.ok)
				throw new Error(
					`mail provider answered ${response.status}: ${(await response.text().catch(() => "")).slice(0, 300)}`,
				);
			const body = (await response.json().catch(() => ({}))) as { result?: { message_id?: unknown } };
			const messageId = body.result?.message_id;
			return typeof messageId === "string" ? { messageId } : {};
		},
	};
}
