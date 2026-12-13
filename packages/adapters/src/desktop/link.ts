import { type DesktopFrame, type ExecResult, OFFLINE } from "@bots/core/desktop";
import { LeaseHeldError, withLease } from "@bots/db";
import { topics } from "@bots/db";
import type pg from "pg";
import type { DesktopRelay, DesktopRequest } from "./relay.ts";

const EXEC_TIMEOUT_MS = 10 * 60_000;
const SESSION_RECHECK_MS = 30_000;
const LEASE_MS = 30_000;
const LEASE_RETRY_MS = 2_000;

export interface DesktopLinkDeps {
	pool: pg.Pool;
	relay: DesktopRelay;
	verifyTicket(ticket: string): Promise<{ accountId: string; sessionId?: string } | undefined>;
	sessionLive(accountId: string, sessionId: string): Promise<boolean>;
	sessionRecheckMs?: number;
}

export interface DesktopSocket {
	send(text: string): void;
	close(code: number, reason: string): void;
}

export function desktopLink(
	deps: DesktopLinkDeps,
	accountId: string,
	socket: DesktopSocket,
): { message(text: string): Promise<void>; closed(): void } {
	let linked: { sessionId?: string; checkedAt: number; tls: boolean } | undefined;
	let open = true;
	const pending = new Map<string, (result: ExecResult) => void>();
	const tunnels = new Map<string, { data(base64: string): void; closed(reason?: string): void }>();
	let stopHolding: (() => void) | undefined;

	const close = (code: number, reason: string) => {
		if (!open) return;
		open = false;
		socket.close(code, reason);
		ended();
	};
	const ended = () => {
		open = false;
		stopHolding?.();
		for (const settle of pending.values()) settle({ ok: false, error: OFFLINE });
		pending.clear();
		for (const tunnel of tunnels.values()) tunnel.closed("offline");
		tunnels.clear();
	};
	const stillSignedIn = async () => {
		if (!linked) return false;
		if (Date.now() - linked.checkedAt < (deps.sessionRecheckMs ?? SESSION_RECHECK_MS)) return true;
		if (linked.sessionId && (await deps.sessionLive(accountId, linked.sessionId))) {
			linked.checkedAt = Date.now();
			return true;
		}
		close(4401, "session ended");
		return false;
	};
	const answer = (request: DesktopRequest): AsyncIterable<string> =>
		request.kind === "exec" ? execOnDesktop(request) : tunnelThroughDesktop(request);
	const gone = () => {
		if (!open) throw new Error(OFFLINE);
	};

	async function* execOnDesktop(request: Extract<DesktopRequest, { kind: "exec" }>): AsyncIterable<string> {
		gone();
		if (!(await stillSignedIn())) throw new Error(OFFLINE);
		const id = crypto.randomUUID();
		const result = await new Promise<ExecResult>((resolve) => {
			const timer = setTimeout(() => {
				pending.delete(id);
				resolve({ ok: false, error: "The owner's computer did not answer in time." });
			}, EXEC_TIMEOUT_MS);
			pending.set(id, (settled) => {
				clearTimeout(timer);
				resolve(settled);
			});
			socket.send(
				JSON.stringify({
					kind: "exec",
					id,
					botId: request.botId,
					session: request.session,
					command: request.command,
				} satisfies DesktopFrame),
			);
		});
		yield JSON.stringify(result);
	}

	async function* tunnelThroughDesktop(request: Extract<DesktopRequest, { kind: "tunnel" }>): AsyncIterable<string> {
		gone();
		if (!(await stillSignedIn())) throw new Error(OFFLINE);
		if (request.tls && !linked?.tls) throw new Error("update the desktop app to load https pages through it");
		const [host, port] = splitTarget(request.target);
		const id = crypto.randomUUID();
		const pieces: string[] = [];
		const state: { done?: string } = {};
		let wake: (() => void) | undefined;
		tunnels.set(id, {
			data: (base64) => {
				pieces.push(base64);
				wake?.();
			},
			closed: (reason) => {
				state.done = reason ?? "end";
				wake?.();
			},
		});
		socket.send(
			JSON.stringify({
				kind: "proxy-open",
				id,
				host,
				port,
				...(request.tls ? { tls: true } : {}),
			} satisfies DesktopFrame),
		);
		socket.send(JSON.stringify({ kind: "proxy-data", id, data: request.request } satisfies DesktopFrame));
		try {
			while (true) {
				while (pieces.length > 0) yield pieces.shift()!;
				if (state.done !== undefined) {
					if (state.done !== "end")
						throw new Error(
							state.done.startsWith("refused") ? "the desktop app would not connect to that address" : state.done,
						);
					return;
				}
				await new Promise<void>((resolve) => (wake = resolve));
			}
		} finally {
			if (tunnels.delete(id)) socket.send(JSON.stringify({ kind: "proxy-close", id } satisfies DesktopFrame));
		}
	}

	const hold = async () => {
		while (open) {
			try {
				await withLease(deps.pool, topics.desktop(accountId), { ttlMs: LEASE_MS }, async (lease) => {
					stopHolding = deps.relay.hold(accountId, lease, answer);
					await new Promise<void>((resolve) => {
						const done = () => resolve();
						lease.signal.addEventListener("abort", done, { once: true });
						const check = setInterval(() => {
							if (!open) {
								clearInterval(check);
								done();
							}
						}, 500);
					});
					stopHolding?.();
				});
			} catch (error) {
				if (!(error instanceof LeaseHeldError)) console.error(`desktop ${accountId}: holding the link`, error);
			}
			if (open) await new Promise((resolve) => setTimeout(resolve, LEASE_RETRY_MS));
		}
	};

	return {
		message: async (text) => {
			let frame: DesktopFrame;
			try {
				frame = JSON.parse(text) as DesktopFrame;
			} catch {
				return close(4400, "bad frame");
			}
			if (!linked) {
				const principal = frame.kind === "auth" ? await deps.verifyTicket(frame.ticket) : undefined;
				if (!principal || principal.accountId !== accountId) return close(4401, "unauthorized");
				linked = {
					...(principal.sessionId ? { sessionId: principal.sessionId } : {}),
					checkedAt: Date.now(),
					tls: frame.kind === "auth" && frame.tls === true,
				};
				void hold();
				return;
			}
			if (!(await stillSignedIn())) return;
			if (frame.kind === "proxy-data") return tunnels.get(frame.id)?.data(frame.data);
			if (frame.kind === "proxy-close") {
				const tunnel = tunnels.get(frame.id);
				tunnels.delete(frame.id);
				return tunnel?.closed(frame.reason);
			}
			if (frame.kind !== "exec-result") return;
			const settle = pending.get(frame.id);
			if (!settle) return;
			pending.delete(frame.id);
			if (frame.refused) settle({ ok: false, error: "The owner declined this command on their computer." });
			else if (frame.error) settle({ ok: false, error: frame.error });
			else settle({ ok: true, output: frame.output ?? "", exitCode: frame.exitCode ?? 0 });
		},
		closed: ended,
	};
}

function splitTarget(target: string): [string, number] {
	const at = target.lastIndexOf(":");
	return [target.slice(0, at).replace(/^\[|\]$/g, ""), Number(target.slice(at + 1))];
}
