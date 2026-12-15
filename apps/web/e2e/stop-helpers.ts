import { spawnSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { type ApiClient, createApiClient } from "@heygofer/protocol";
import type { APIRequestContext, BrowserContext, Page } from "@playwright/test";
import type { Reply } from "./support/fake-model-server.ts";

export const WEB = "http://localhost:5190";

export function apiOf(request: APIRequestContext): ApiClient {
	return createApiClient(async (input, init) => {
		const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
		const response = await request.fetch(url, {
			method: init?.method ?? "GET",
			headers: { ...Object.fromEntries(new Headers(init?.headers)), origin: WEB },
			...(init?.body ? { data: init.body as string } : {}),
		});
		const status = response.status();
		return new Response(status === 204 ? null : new Uint8Array(await response.body()), { status, headers: response.headers() });
	}, WEB);
}

const modelServer = () => process.env.BOTS_FAKE_MODEL_URL!.replace(/\/v1$/, "");

export async function script(request: APIRequestContext, forBot: Record<string, Reply[]>): Promise<void> {
	await request.post(`${modelServer()}/__script`, { data: { forBot } });
}

export type ModelRequest = { bot?: string; user: string; recent: string; tool?: string; tools: string[]; start: number; end?: number };
export async function modelRequests(request: APIRequestContext): Promise<ModelRequest[]> {
	return ((await (await request.get(`${modelServer()}/__requests`)).json()) as { requests: ModelRequest[] }).requests;
}

export async function until<T>(check: () => Promise<T | undefined | false>, what: string, timeoutMs = 30_000): Promise<T> {
	const deadline = Date.now() + timeoutMs;
	for (;;) {
		const value = await check().catch(() => undefined);
		if (value) return value;
		if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
		await new Promise((resolve) => setTimeout(resolve, 250));
	}
}

export async function threadTexts(api: ApiClient, botId: string): Promise<string[]> {
	const view = await api.getHistory({ botId, limit: 500 });
	return view.entries.flatMap((entry) => (entry.kind === "message" ? [entry.text] : []));
}

export const hmacHex = (secret: string, text: string) => createHmac("sha256", secret).update(text).digest("hex");

export function postGitHub(request: APIRequestContext, event: string, payload: unknown) {
	const body = JSON.stringify(payload);
	return request.post(`${WEB}/hooks/github`, {
		headers: { "x-github-event": event, "x-hub-signature-256": `sha256=${hmacHex(process.env.E2E_GITHUB_WEBHOOK_SECRET!, body)}`, "content-type": "application/json" },
		data: body,
	});
}

export function postSlack(request: APIRequestContext, payload: unknown) {
	const body = JSON.stringify(payload);
	const timestamp = String(Math.floor(Date.now() / 1000));
	return request.post(`${WEB}/hooks/slack`, {
		headers: { "x-slack-request-timestamp": timestamp, "x-slack-signature": `v0=${hmacHex(process.env.E2E_SLACK_SIGNING_SECRET!, `v0:${timestamp}:${body}`)}`, "content-type": "application/json" },
		data: body,
	});
}

export async function accountId(context: BrowserContext): Promise<string> {
	return ((await (await context.request.get(`${WEB}/api/account`)).json()) as { id: string }).id;
}

export function sendMailToBot(request: APIRequestContext, mail: { from: string; to: string; subject: string; messageId: string; text: string }) {
	const raw = [`From: ${mail.from}`, `To: ${mail.to}`, `Subject: ${mail.subject}`, `Message-ID: ${mail.messageId}`, "Content-Type: text/plain; charset=utf-8", "", mail.text, ""].join("\r\n");
	const body = JSON.stringify({ from: mail.from, to: mail.to, raw });
	const timestamp = String(Math.floor(Date.now() / 1000));
	const signature = createHmac("sha256", process.env.E2E_INBOUND_MAIL_SECRET!).update(`${timestamp}.${body}`).digest("hex");
	return request.post(`${process.env.E2E_API_URL}/hooks/email`, {
		headers: { "content-type": "application/json", "x-mail-timestamp": timestamp, "x-mail-signature": signature },
		data: body,
	});
}

export type SentMail = { from: string; to: string; subject: string; text: string };

export function sentMail(): SentMail[] {
	const file = process.env.E2E_MAIL_LOG!;
	if (!existsSync(file)) return [];
	return readFileSync(file, "utf8")
		.split(/\r?\n/)
		.filter(Boolean)
		.map((line) => {
			const mail = JSON.parse(line) as { from: string | { address: string }; to: string; subject: string; text?: string };
			return { from: typeof mail.from === "string" ? mail.from : mail.from.address, to: mail.to, subject: mail.subject, text: mail.text ?? "" };
		});
}

export async function installSlack(page: Page): Promise<void> {
	await page.goto("/settings/channels");
	const popup = page.waitForEvent("popup");
	await page.getByRole("button", { name: /Add to Slack|Reinstall/ }).click();
	const consent = await popup;
	await consent.getByRole("button").filter({ hasText: /ada|allow|authorize|continue/i }).first().click();
	await consent.waitForURL(/\/settings\/channels\?slack=installed/);
	await consent.close();
}

export function postTelegram(request: APIRequestContext, chatId: number, text: string) {
	const id = Math.floor(Math.random() * 1e9);
	return request.post(`${WEB}/hooks/telegram`, {
		headers: { "x-telegram-bot-api-secret-token": process.env.E2E_TELEGRAM_SECRET!, "content-type": "application/json" },
		data: JSON.stringify({ update_id: id, message: { message_id: id, chat: { id: chatId, type: "private" }, from: { id: chatId }, text } }),
	});
}

export async function telegramSent(request: APIRequestContext, chatId: number): Promise<string[]> {
	const base = process.env.E2E_TELEGRAM_URL!.replace(/\/bot[^/]*$/, "");
	const all = (await (await request.get(`${base}/test/sent`)).json()) as { chat_id: string | number; text: string }[];
	return all.filter((message) => String(message.chat_id) === String(chatId)).map((message) => message.text);
}

export async function killApi(): Promise<void> {
	const pidFile = process.env.E2E_API_PID_FILE!;
	const pid = readFileSync(pidFile, "utf8").trim();
	if (!pid) throw new Error("no bots-api pid");
	if (process.platform === "win32") spawnSync("taskkill", ["/T", "/F", "/PID", pid]);
	else process.kill(-Number(pid), "SIGKILL");
	await until(
		async () =>
			readFileSync(pidFile, "utf8").trim() !== pid &&
			(await fetch(`${process.env.E2E_API_URL}/api/account`)).status === 401,
		"bots-api to start again",
		120_000,
	);
}

export async function modelSaw(request: APIRequestContext, text: string): Promise<number> {
	return ((await (await request.get(`${modelServer()}/__seen?text=${encodeURIComponent(text)}`)).json()) as { count: number }).count;
}

export const fakeServiceOrigin = () => new URL(process.env.BOTS_FAKE_MODEL_URL!).origin;
