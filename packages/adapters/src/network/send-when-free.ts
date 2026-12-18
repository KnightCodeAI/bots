import { neverConnected } from "@heygofer/core/web";

const NOT_NOW = new Set([429, 503]);
const WAITS_MS = [1_000, 5_000];
const ASKED_WAIT_MAX_MS = 60_000;

export async function sendWhenFree(url: string | URL, init: RequestInit): Promise<Response> {
	for (const wait of WAITS_MS) {
		const response = await fetch(url, init).catch((error: unknown) => {
			if (!neverConnected(error)) throw error;
			return undefined;
		});
		if (response && !NOT_NOW.has(response.status)) return response;
		const header = response?.headers.get("retry-after");
		const asked = header ? Number(header) * 1_000 : Number.NaN;
		if (response && asked > ASKED_WAIT_MAX_MS) return response;
		await response?.body?.cancel();
		await new Promise((resolve) => setTimeout(resolve, asked >= 0 ? asked : wait));
	}
	return fetch(url, init);
}
