import { sandboxOrigin } from "@heygofer/core/connectors";
import type { IntegrationProvider } from "@heygofer/ports";
import { parse as parseYaml } from "yaml";
import { publicOnlyFetch } from "../network/public-fetch.ts";
import { ComposioClient } from "../providers/integration/composio/index.ts";

export interface ConnectorSettings {
	integration?: IntegrationProvider;
	allowPrivate: readonly string[];
	transport: (url: URL, init: RequestInit) => Promise<Response>;
	sandboxOrigin: string;
	panelAncestors: readonly string[];
	readYaml(text: string): unknown;
}

function panelOrigin(configured: string | undefined, appOrigin: string): string {
	const origin = configured || sandboxOrigin(appOrigin);
	try {
		return new URL(origin).origin;
	} catch {
		throw new Error(`SANDBOX_ORIGIN is needed: ${appOrigin} has no "sandbox-" sibling name for MCP App panels`);
	}
}

export function connectorSettingsFrom(
	env: Readonly<Record<string, string | undefined>>,
	appOrigin: string,
): ConnectorSettings {
	const key = env.COMPOSIO_API_KEY?.trim();
	const baseUrl = env.COMPOSIO_BASE_URL?.trim();
	const emulator = env.EMULATE_MCP_URL?.trim();
	const allowPrivate = emulator ? [new URL(emulator).host] : [];
	return {
		...(key
			? {
					integration: new ComposioClient({
						apiKey: key,
						...(baseUrl ? { baseUrl } : {}),
						uploadFetch: publicOnlyFetch(baseUrl ? [...allowPrivate, new URL(baseUrl).host] : allowPrivate),
					}),
				}
			: {}),
		allowPrivate,
		transport: publicOnlyFetch(allowPrivate),
		readYaml: (text) => parseYaml(text, { maxAliasCount: 100 }),
		sandboxOrigin: panelOrigin(env.SANDBOX_ORIGIN?.trim(), appOrigin),
		panelAncestors: (env.PANEL_ANCESTORS ?? "")
			.split(",")
			.map((origin) => origin.trim())
			.filter(Boolean),
	};
}
