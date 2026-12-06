// Remote MCP servers in the cloud (spec section 9): Streamable HTTP through the guarded fetch, so the server's address,
// its redirects and its OAuth endpoints are all checked, and the user's token only reaches the server's own origin. A
// server still on the older HTTP+SSE transport is reached that way: an address ending in /sse goes straight to it, and
// any other falls back to it when the Streamable HTTP start is refused as unknown (400, 404 or 405). Copied from the
// Worker's connectors/mcp.ts.
import {
	type AuthProvider,
	type CallToolResult,
	McpAuthRequiredError,
	McpClient,
	McpHttpError,
	SseTransport,
	StreamableHttpTransport,
	type Tool,
} from "@knightcode/mcp";
import { type FetchPolicy, guardedFetcher } from "./guarded-fetch.ts";

export interface McpConnection {
	url: string;
	/** The user's token for this server (from its OAuth flow or an API key), sent only to its origin. */
	token?: string;
	headers?: Record<string, string>;
	/** OAuth tokens, refreshed after a 401; used instead of `token`. */
	authProvider?: AuthProvider;
	/** How long one request may take (60 s when not given). */
	timeoutMs?: number;
}

/** An address that names the older transport's stream. */
export const isSseAddress = (url: string) => /\/sse\/?$/i.test(new URL(url).pathname);

/** Whether a Streamable HTTP start failed the way a server on the older transport refuses it. */
export const refusesStreamableHttp = (error: unknown) =>
	error instanceof McpHttpError && !(error instanceof McpAuthRequiredError) && [400, 404, 405].includes(error.status);

/** A connected client; close it when done. Calls time out after 60 s. */
export async function connectMcp(connection: McpConnection, policy: FetchPolicy): Promise<McpClient> {
	const client = () =>
		new McpClient({ name: "knightcode-bots", version: "0.1.0", requestTimeoutMs: connection.timeoutMs ?? 60_000 });
	const common = {
		url: connection.url,
		headers: { ...connection.headers, ...(connection.token ? { authorization: `Bearer ${connection.token}` } : {}) },
		fetch: guardedFetcher(policy),
		...(connection.authProvider ? { authProvider: connection.authProvider } : {}),
	};
	const overSse = async () => {
		const sse = client();
		await sse.connect(new SseTransport(common));
		return sse;
	};
	if (isSseAddress(connection.url)) return overSse().catch((error: unknown) => onceMore(error, overSse));
	const overHttp = async () => {
		const http = client();
		try {
			// Bots call tools and read the answers; a standing server stream would hold the object open.
			await http.connect(new StreamableHttpTransport({ ...common, openGetStream: false }));
			return http;
		} catch (error) {
			await http.close().catch(() => undefined);
			throw error;
		}
	};
	try {
		return await overHttp().catch((error: unknown) => onceMore(error, overHttp));
	} catch (error) {
		if (!refusesStreamableHttp(error)) throw error;
		return overSse();
	}
}

/** Error codes of a connection that never opened: nothing reached the server, so asking again sends nothing twice. */
const NOT_CONNECTED = new Set([
	"ECONNREFUSED",
	"EHOSTUNREACH",
	"ENETUNREACH",
	"EAI_AGAIN",
	"UND_ERR_CONNECT_TIMEOUT",
	"ECONNABORTED",
	// Bun's names for the same.
	"ConnectionRefused",
	"FailedToOpenSocket",
]);

/** Whether `error` (or what caused it) says the connection never opened. */
export function neverConnected(error: unknown): boolean {
	for (let at = error, depth = 0; at && depth < 5; depth++) {
		const code = (at as { code?: unknown }).code;
		if (typeof code === "string" && NOT_CONNECTED.has(code)) return true;
		at = (at as { cause?: unknown }).cause;
	}
	return false;
}

/**
 * One more try after a connection that never opened (a network that drops some new connections, a server mid-restart):
 * the check and the bot's call would otherwise say the server cannot be reached while it works. Anything else, such as
 * a reset after the request went out, an HTTP status or a timeout, is thrown as it is.
 */
async function onceMore<T>(error: unknown, again: () => Promise<T>): Promise<T> {
	if (!neverConnected(error)) throw error;
	await new Promise((resolve) => setTimeout(resolve, 300));
	return again();
}

/** The server's tools, connecting and closing around the call. */
export async function listMcpTools(connection: McpConnection, policy: FetchPolicy): Promise<Tool[]> {
	const client = await connectMcp(connection, policy);
	try {
		return await client.listTools();
	} finally {
		await client.close();
	}
}

export async function callMcpTool(
	connection: McpConnection,
	policy: FetchPolicy,
	name: string,
	args: Record<string, unknown>,
): Promise<CallToolResult> {
	const client = await connectMcp(connection, policy);
	try {
		return await client.callTool(name, args);
	} finally {
		await client.close();
	}
}
