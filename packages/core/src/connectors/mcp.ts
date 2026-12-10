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
import { type FetchPolicy, guardedFetcher } from "../web/guarded-fetch.ts";

export interface McpConnection {
	url: string;
	token?: string;
	headers?: Record<string, string>;
	authProvider?: AuthProvider;
	timeoutMs?: number;
}

export const isSseAddress = (url: string) => /\/sse\/?$/i.test(new URL(url).pathname);

export const refusesStreamableHttp = (error: unknown) =>
	error instanceof McpHttpError && !(error instanceof McpAuthRequiredError) && [400, 404, 405].includes(error.status);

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

export function neverConnected(error: unknown): boolean {
	for (let at = error, depth = 0; at && depth < 5; depth++) {
		const code = (at as { code?: unknown }).code;
		if (typeof code === "string" && NOT_CONNECTED.has(code)) return true;
		at = (at as { cause?: unknown }).cause;
	}
	return false;
}

async function onceMore<T>(error: unknown, again: () => Promise<T>): Promise<T> {
	if (!neverConnected(error)) throw error;
	await new Promise((resolve) => setTimeout(resolve, 300));
	return again();
}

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
