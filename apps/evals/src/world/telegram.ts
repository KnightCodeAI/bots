import { createServer, type IncomingMessage } from "node:http";

export const TELEGRAM_TOKEN = "700100:evals-token";
export const TELEGRAM_SECRET = "evals-telegram-secret";
export const OWNER_CHAT = 7001;

const read = (request: IncomingMessage) =>
	new Promise<string>((resolve) => {
		let body = "";
		request.on("data", (chunk) => (body += chunk));
		request.on("end", () => resolve(body));
	});

export interface TelegramWorld {
	url: string;
	sent: Array<{ at: number; text: string }>;
	close(): Promise<void>;
}

export async function startTelegram(): Promise<TelegramWorld> {
	const sent: TelegramWorld["sent"] = [];
	let nextId = 1;
	const server = createServer(async (request, response) => {
		const json = (body: unknown) => response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(body));
		const method = new URL(request.url ?? "/", "http://telegram").pathname.replace(`/bot${TELEGRAM_TOKEN}/`, "");
		const body = request.method === "POST" ? await read(request) : "";
		if (method === "getMe") return json({ ok: true, result: { id: 700100, is_bot: true, username: "EvalsBot" } });
		if (method === "sendMessage") {
			const { chat_id, text } = JSON.parse(body) as { chat_id: number | string; text: string };
			if (String(chat_id) === String(OWNER_CHAT)) sent.push({ at: Date.now(), text });
			return json({ ok: true, result: { message_id: nextId++, chat: { id: chat_id }, text } });
		}
		return json({ ok: true, result: true });
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	const { port } = server.address() as { port: number };
	return {
		url: `http://127.0.0.1:${port}`,
		sent,
		close: () => new Promise<void>((resolve) => server.close(() => resolve())),
	};
}

export const ownerUpdate = (text: string, messageId: number) => ({
	update_id: messageId,
	message: {
		message_id: messageId,
		date: Math.floor(Date.now() / 1000),
		chat: { id: OWNER_CHAT, type: "private" },
		from: { id: OWNER_CHAT, is_bot: false, first_name: "Owner" },
		text,
	},
});
