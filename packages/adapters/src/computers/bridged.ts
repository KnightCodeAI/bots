import type { Transport, TransportEvents } from "@knightcode/env";
import type {
	BrowserRequest,
	BrowserResult,
	ComputerProvider,
	DesktopRequest,
	DesktopResult,
	SnapshotHandle,
	VncChannel,
} from "@heygofer/core/computers";
import { type WebSocketLike, webSocketTransport } from "./web-socket-transport.ts";

export const BRIDGE_PORT = 8080;

export type BridgeSocket = WebSocketLike;

export abstract class BridgedComputerProvider implements ComputerProvider {
	abstract bridge(path: string, init?: RequestInit): Promise<Response>;
	abstract bridgeSocket(path: string): Promise<BridgeSocket>;
	abstract provision(id: string): Promise<void>;
	abstract reconnect(id: string): Promise<boolean>;
	abstract stop(id: string): Promise<void>;
	abstract destroy(id: string): Promise<void>;
	abstract snapshot(id: string, generation: number): Promise<SnapshotHandle>;
	abstract restoreSnapshot(id: string, handle: SnapshotHandle): Promise<void>;

	async transport(_id: string, botUser: string, token: string, events: TransportEvents): Promise<Transport> {
		return webSocketTransport(await this.bridgeSocket(`/env?user=${encodeURIComponent(botUser)}`), token, events);
	}

	async vnc(_id: string, botUser: string): Promise<VncChannel | undefined> {
		const socket = await this.bridgeSocket(`/vnc?user=${encodeURIComponent(botUser)}`);
		socket.binaryType = "arraybuffer";
		const opened = await new Promise<boolean>((resolve) => {
			socket.addEventListener("open", () => resolve(true));
			socket.addEventListener("error", () => resolve(false));
			socket.addEventListener("close", () => resolve(false));
		});
		if (!opened) return undefined;
		// The display greets as soon as it is reached, before the screen listens: those bytes wait for it.
		let listener: ((data: Uint8Array) => void) | undefined;
		const early: Uint8Array[] = [];
		socket.addEventListener("message", (event) => {
			const data = event.data;
			const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : data instanceof Uint8Array ? data : undefined;
			if (!bytes) return;
			if (listener) listener(bytes);
			else early.push(bytes);
		});
		return {
			send: (data) => socket.send(data),
			close: () => socket.close(1000, "viewer left"),
			onMessage: (next) => {
				listener = next;
				for (const bytes of early.splice(0)) next(bytes);
			},
			onClose: (listener) => {
				socket.addEventListener("close", () => listener());
				socket.addEventListener("error", () => listener());
			},
		};
	}

	async screenModule(_id: string, path: string): Promise<{ body: ArrayBuffer; type: string } | undefined> {
		const response = await this.bridge(`/screen/${path}`);
		if (!response.ok) return undefined;
		return {
			body: await response.arrayBuffer(),
			type: response.headers.get("content-type") ?? "text/javascript; charset=utf-8",
		};
	}

	async *exportWorkspace(_id: string): AsyncIterable<Uint8Array> {
		const response = await this.bridge("/export", { method: "POST" });
		if (!response.ok) throw new Error(`export failed (${response.status})`);
		yield* chunks(response.body);
	}

	async importWorkspace(_id: string, data: AsyncIterable<Uint8Array>): Promise<void> {
		const response = await this.bridge("/import", {
			method: "POST",
			body: toStream(data),
			duplex: "half",
		} as RequestInit);
		if (!response.ok) throw new Error(`import failed (${response.status}): ${await response.text()}`);
	}

	async browser(
		_id: string,
		botUser: string,
		request: BrowserRequest,
		_page?: { status: number; body: string },
		signal?: AbortSignal,
	): Promise<BrowserResult> {
		const response = await this.bridge(`/browser?user=${encodeURIComponent(botUser)}`, {
			method: "POST",
			body: JSON.stringify(request),
			...(signal ? { signal } : {}),
		});
		return (await response.json()) as BrowserResult;
	}

	async desktop(_id: string, botUser: string, request: DesktopRequest, signal?: AbortSignal): Promise<DesktopResult> {
		const response = await this.bridge(`/desktop?user=${encodeURIComponent(botUser)}`, {
			method: "POST",
			body: JSON.stringify(request),
			...(signal ? { signal } : {}),
		});
		return (await response.json()) as DesktopResult;
	}

	async runSetup(_id: string, script: string): Promise<{ code: number; output: string }> {
		const response = await this.bridge("/setup", { method: "POST", body: script });
		if (!response.ok) throw new Error(`setup failed to start (${response.status})`);
		return (await response.json()) as { code: number; output: string };
	}
}

async function* chunks(body: ReadableStream<Uint8Array> | null): AsyncIterable<Uint8Array> {
	if (!body) return;
	const reader = body.getReader();
	for (;;) {
		const { done, value } = await reader.read();
		if (done) return;
		yield value;
	}
}

function toStream(source: AsyncIterable<Uint8Array>): ReadableStream<Uint8Array> {
	const iterator = source[Symbol.asyncIterator]();
	return new ReadableStream<Uint8Array>({
		async pull(controller) {
			const next = await iterator.next();
			if (next.done) controller.close();
			else controller.enqueue(next.value);
		},
	});
}
