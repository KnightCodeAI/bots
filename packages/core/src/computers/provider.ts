import type { Transport, TransportEvents } from "@knightcode/env";
import type { BrowserRequest, BrowserResult, DesktopRequest, DesktopResult } from "./browser-tools.ts";

export interface CapabilityUrl {
	url: string;
	expiresAt: number;
}

export interface VncChannel {
	send(data: Uint8Array): void;
	close(): void;
	onMessage(listener: (data: Uint8Array) => void): void;
	onClose(listener: () => void): void;
}

export interface SnapshotHandle {
	id: string;
	generation: number;
	createdAt: number;
}

export interface ComputerProvider {
	readonly keepsMemory?: boolean;
	resume?(id: string): Promise<boolean>;
	provision(id: string): Promise<void>;
	reconnect(id: string): Promise<boolean>;
	keepAlive?(id: string): Promise<boolean>;
	stop(id: string): Promise<void>;
	destroy(id: string): Promise<void>;
	transport(id: string, botUser: string, token: string, events: TransportEvents): Promise<Transport>;
	vnc?(id: string, botUser: string): Promise<VncChannel | undefined>;
	screenModule?(id: string, path: string): Promise<{ body: ArrayBuffer; type: string } | undefined>;
	exportWorkspace(id: string): AsyncIterable<Uint8Array>;
	importWorkspace(id: string, data: AsyncIterable<Uint8Array>): Promise<void>;
	snapshot(id: string, generation: number): Promise<SnapshotHandle>;
	restoreSnapshot(id: string, handle: SnapshotHandle): Promise<void>;
	browser?(
		id: string,
		botUser: string,
		request: BrowserRequest,
		page?: { status: number; body: string },
		signal?: AbortSignal,
	): Promise<BrowserResult>;
	desktop?(id: string, botUser: string, request: DesktopRequest, signal?: AbortSignal): Promise<DesktopResult>;
	runSetup?(id: string, script: string): Promise<{ code: number; output: string }>;
}

export async function botUserFor(botId: string): Promise<string> {
	const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(botId)));
	return `bot_${Array.from(digest.subarray(0, 8), (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export const chromeProfileDir = (botUser: string) => `/home/${botUser}/.config/chromium`;
export const SHARED_DIR = "/home/shared";
