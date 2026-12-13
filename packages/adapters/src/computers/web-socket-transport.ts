import type { Transport, TransportEvents } from "@knightcode/env";

export interface WebSocketLike {
	binaryType?: string;
	readonly readyState?: number;
	send(data: Uint8Array): void;
	close(code?: number, reason?: string): void;
	addEventListener(type: "open", listener: () => void): void;
	addEventListener(type: "message", listener: (event: { data: unknown }) => void): void;
	addEventListener(type: "close", listener: (event: { code?: number; reason?: string }) => void): void;
	addEventListener(type: "error", listener: (event: unknown) => void): void;
}

const CONNECTING = 0;
const OPEN = 1;

export function webSocketTransport(socket: WebSocketLike, token: string, events: TransportEvents): Transport {
	const waiting: Uint8Array[] = [];
	let synced = false;
	let ended = false;
	const end = (reason: string) => {
		if (ended) return;
		ended = true;
		events.end(reason);
	};
	const close = () => {
		try {
			socket.close(1000, "closed");
		} catch {}
	};
	socket.binaryType = "arraybuffer";
	socket.addEventListener("open", () => {
		for (const frame of waiting.splice(0)) socket.send(frame);
	});
	socket.addEventListener("message", (event) => {
		if (ended) return;
		const data = event.data;
		const bytes =
			data instanceof ArrayBuffer
				? new Uint8Array(data)
				: ArrayBuffer.isView(data)
					? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
					: undefined;
		if (!bytes) return;
		if (!synced) {
			synced = true;
			events.data(new TextEncoder().encode(`PI-ENV ${token}\n`));
		}
		events.data(bytes);
	});
	socket.addEventListener("close", (event) =>
		end(`knightcode-env socket closed${event.reason ? `: ${event.reason}` : ""}`),
	);
	socket.addEventListener("error", () => {
		close();
		end("knightcode-env socket failed");
	});
	return {
		write(data) {
			if (ended) return;
			if (socket.readyState === CONNECTING) waiting.push(data);
			else if (socket.readyState === undefined || socket.readyState === OPEN) socket.send(data);
		},
		close() {
			close();
			end("Connection closed");
		},
	};
}
