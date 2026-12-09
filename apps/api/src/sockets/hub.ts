import { type Fanout, type Signal } from "@bots/db";

export interface HubSocket {
	signal(signal: Signal): void;
	resync(): void;
}

export class SocketHub {
	readonly #fanout: Fanout;
	readonly #topics = new Map<string, { sockets: Set<HubSocket>; unsubscribe: () => void }>();
	readonly #sockets = new Map<HubSocket, Set<string>>();
	readonly #stopResync: () => void;

	constructor(fanout: Fanout) {
		this.#fanout = fanout;
		this.#stopResync = fanout.onReconnect(() => {
			for (const socket of this.#sockets.keys()) socket.resync();
		});
	}

	join(socket: HubSocket, topic: string): void {
		const own = this.#sockets.get(socket) ?? new Set<string>();
		this.#sockets.set(socket, own);
		if (own.has(topic)) return;
		own.add(topic);
		let entry = this.#topics.get(topic);
		if (entry === undefined) {
			const sockets = new Set<HubSocket>();
			const unsubscribe = this.#fanout.subscribe(topic, (signal) => {
				for (const member of sockets) member.signal(signal);
			});
			entry = { sockets, unsubscribe };
			this.#topics.set(topic, entry);
		}
		entry.sockets.add(socket);
	}

	leave(socket: HubSocket, topic: string): void {
		this.#sockets.get(socket)?.delete(topic);
		const entry = this.#topics.get(topic);
		if (entry === undefined) return;
		entry.sockets.delete(socket);
		if (entry.sockets.size === 0) {
			entry.unsubscribe();
			this.#topics.delete(topic);
		}
	}

	drop(socket: HubSocket): void {
		for (const topic of [...(this.#sockets.get(socket) ?? [])]) this.leave(socket, topic);
		this.#sockets.delete(socket);
	}

	topics(): string[] {
		return [...this.#topics.keys()];
	}

	close(): void {
		this.#stopResync();
		for (const entry of this.#topics.values()) entry.unsubscribe();
		this.#topics.clear();
		this.#sockets.clear();
	}
}
