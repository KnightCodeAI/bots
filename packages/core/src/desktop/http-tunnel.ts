const encoder = new TextEncoder();
const decoder = new TextDecoder();
const HEAD_LIMIT = 64 * 1024;

export function requestBytes(
	url: URL,
	init: { method: string; headers: Record<string, string>; body?: string },
): Uint8Array {
	const body = encoder.encode(init.body ?? "");
	const skip = new Set(["host", "connection", "content-length", "accept-encoding", "transfer-encoding"]);
	const lines = [
		`${init.method.toUpperCase()} ${url.pathname}${url.search} HTTP/1.1`,
		`Host: ${url.host}`,
		...Object.entries(init.headers).flatMap(([name, value]) =>
			skip.has(name.toLowerCase()) || /[\r\n]/.test(name + value) ? [] : [`${name}: ${value}`],
		),
		"Accept-Encoding: identity",
		"Connection: close",
		...(body.length > 0 || !["GET", "HEAD"].includes(init.method.toUpperCase())
			? [`Content-Length: ${body.length}`]
			: []),
		"",
		"",
	];
	const head = encoder.encode(lines.join("\r\n"));
	const bytes = new Uint8Array(head.length + body.length);
	bytes.set(head);
	bytes.set(body, head.length);
	return bytes;
}

function indexOf(bytes: Uint8Array, mark: number[]): number {
	outer: for (let at = 0; at <= bytes.length - mark.length; at++) {
		for (let offset = 0; offset < mark.length; offset++) if (bytes[at + offset] !== mark[offset]) continue outer;
		return at;
	}
	return -1;
}

export interface ResponseHandlers {
	head(status: number, headers: Headers): void;
	body(bytes: Uint8Array): void;
	end(): void;
	error(reason: string): void;
}

export class HttpResponseReader {
	readonly #handlers: ResponseHandlers;
	#buffer: Uint8Array = new Uint8Array(0);
	#stage: "head" | "length" | "chunk-size" | "chunk-data" | "chunk-end" | "until-close" | "done" = "head";
	#left = 0;

	constructor(handlers: ResponseHandlers) {
		this.#handlers = handlers;
	}

	get done(): boolean {
		return this.#stage === "done";
	}

	#finish(error?: string): void {
		if (this.#stage === "done") return;
		this.#stage = "done";
		this.#buffer = new Uint8Array(0);
		if (error) this.#handlers.error(error);
		else this.#handlers.end();
	}

	feed(bytes: Uint8Array): void {
		if (this.#stage === "done") return;
		const joined = new Uint8Array(this.#buffer.length + bytes.length);
		joined.set(this.#buffer);
		joined.set(bytes, this.#buffer.length);
		this.#buffer = joined;
		for (;;) {
			const buffer = this.#buffer;
			if (this.#stage === "head") {
				const at = indexOf(buffer, [13, 10, 13, 10]);
				if (at < 0) return buffer.length > HEAD_LIMIT ? this.#finish("The server's answer was not HTTP.") : undefined;
				const [first = "", ...lines] = decoder.decode(buffer.subarray(0, at)).split("\r\n");
				this.#buffer = buffer.subarray(at + 4);
				const status = Number(/^HTTP\/1\.[01] (\d{3})/.exec(first)?.[1] ?? 0);
				if (!status) return this.#finish("The server's answer was not HTTP.");
				if (status < 200) continue;
				const headers = new Headers();
				for (const line of lines) {
					const colon = line.indexOf(":");
					if (colon > 0) headers.append(line.slice(0, colon).trim(), line.slice(colon + 1).trim());
				}
				const length = headers.get("content-length");
				const chunked = /chunked/i.test(headers.get("transfer-encoding") ?? "");
				this.#handlers.head(status, headers);
				if (chunked) this.#stage = "chunk-size";
				else if (length !== null) {
					this.#left = Number(length);
					if (!(this.#left > 0)) return this.#finish();
					this.#stage = "length";
				} else this.#stage = "until-close";
			} else if (this.#stage === "until-close") {
				if (buffer.length > 0) this.#handlers.body(buffer.slice());
				this.#buffer = new Uint8Array(0);
				return;
			} else if (this.#stage === "length" || this.#stage === "chunk-data") {
				if (buffer.length === 0) return;
				const take = Math.min(this.#left, buffer.length);
				this.#handlers.body(buffer.slice(0, take));
				this.#buffer = buffer.subarray(take);
				this.#left -= take;
				if (this.#left > 0) return;
				if (this.#stage === "length") return this.#finish();
				this.#stage = "chunk-end";
			} else if (this.#stage === "chunk-end") {
				if (buffer.length < 2) return;
				this.#buffer = buffer.subarray(2);
				this.#stage = "chunk-size";
			} else if (this.#stage === "chunk-size") {
				const at = indexOf(buffer, [13, 10]);
				if (at < 0) return buffer.length > 1024 ? this.#finish("The server's answer was cut short.") : undefined;
				const size = Number.parseInt(decoder.decode(buffer.subarray(0, at)).split(";")[0]!.trim(), 16);
				if (!Number.isFinite(size) || size < 0) return this.#finish("The server's answer was cut short.");
				this.#buffer = buffer.subarray(at + 2);
				if (size === 0) return this.#finish();
				this.#left = size;
				this.#stage = "chunk-data";
			} else return;
		}
	}

	closed(reason?: string): void {
		if (this.#stage === "done") return;
		if (this.#stage === "until-close" && (!reason || reason === "end")) return this.#finish();
		this.#finish(
			this.#stage === "head"
				? `The server did not answer${reason && reason !== "end" ? ` (${reason})` : ""}.`
				: "The server's answer was cut short.",
		);
	}
}
