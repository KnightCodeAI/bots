import { Connection } from "@knightcode/env";
import { describe, expect, it } from "vitest";
import { type WebSocketLike, webSocketTransport } from "../src/computers/web-socket-transport.ts";

const REQUEST = 1;
const RESULT = 2;

type Listener = (event: { data: unknown; reason?: string }) => void;

function frame(type: number, id: number, json: object): ArrayBuffer {
	const body = new TextEncoder().encode(JSON.stringify(json));
	const bytes = new Uint8Array(13 + body.length);
	const view = new DataView(bytes.buffer);
	view.setUint32(0, 9 + body.length);
	view.setUint8(4, type);
	view.setUint32(5, id);
	view.setUint32(9, body.length);
	bytes.set(body, 13);
	return bytes.buffer;
}

function unframe(data: Uint8Array): { type: number; id: number; json: { op?: string } } {
	const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
	const length = view.getUint32(9);
	return {
		type: view.getUint8(4),
		id: view.getUint32(5),
		json: JSON.parse(new TextDecoder().decode(data.subarray(13, 13 + length))) as { op?: string },
	};
}

class FakeBridge implements WebSocketLike {
	binaryType = "blob";
	readyState = 0;
	readonly requests: string[] = [];
	private readonly listeners = new Map<string, Listener[]>();

	addEventListener(type: string, listener: Listener): void {
		this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
	}

	emit(type: string, event: { data: unknown; reason?: string } = { data: undefined }): void {
		for (const listener of this.listeners.get(type) ?? []) listener(event);
	}

	open(): void {
		this.readyState = 1;
		this.emit("open");
	}

	send(data: Uint8Array): void {
		const { type, id, json } = unframe(data);
		if (type !== REQUEST) return;
		this.requests.push(json.op ?? "");
		if (json.op !== "hello") return;
		const info = {
			protocol: 1,
			version: "bridge-test",
			os: "linux",
			arch: "x86_64",
			home: "/home/u",
			tmpdir: "/home/u/.tmp",
		};
		this.emit("message", {
			data: frame(RESULT, id, { ...info, separator: "/", cwd: "/home/u", driveCwds: {}, pid: 7 }),
		});
	}

	close(_code?: number, reason?: string): void {
		this.readyState = 3;
		this.emit("close", { data: undefined, reason: reason ?? "" });
	}
}

describe("webSocketTransport", () => {
	it("holds frames until the bridge opens and reads its whole-frame replies without a sync line", async () => {
		const bridge = new FakeBridge();
		const connection = new Connection({
			transport: async (token, events) => webSocketTransport(bridge, token, events),
		});
		const info = connection.info();
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(bridge.requests).toEqual([]);
		bridge.open();
		expect(await info).toMatchObject({ protocol: 1, version: "bridge-test", pid: 7 });
		expect(bridge.binaryType).toBe("arraybuffer");
		connection.close();
	});

	it("fails a request in flight when the bridge closes the socket", async () => {
		const bridge = new FakeBridge();
		bridge.open();
		const connection = new Connection({
			transport: async (token, events) => webSocketTransport(bridge, token, events),
		});
		await connection.info();
		const stat = connection.request("stat", { path: "/home/u" });
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(bridge.requests).toEqual(["hello", "stat"]);
		bridge.emit("close", { data: undefined, reason: "knightcode-env ended" });
		await expect(stat).rejects.toThrow("knightcode-env socket closed: knightcode-env ended");
		connection.close();
	});
});
