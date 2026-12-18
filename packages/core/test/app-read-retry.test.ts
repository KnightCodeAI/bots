import type { IntegrationProvider } from "@heygofer/ports";
import { expect, it } from "vitest";
import { executeAppTool } from "../src/connectors/app-tools.ts";

it("tells the app provider which calls are reads, so only those may be sent again when it is busy", async () => {
	const sent: { tool: string; read: boolean | undefined }[] = [];
	const tools: Record<string, string[]> = { GMAIL_FETCH_EMAILS: ["readOnlyHint"], GMAIL_SEND_EMAIL: [] };
	const provider = {
		tool: async (slug: string) => ({ slug, toolkit: { slug: "gmail" }, tags: tools[slug], input_parameters: {} }),
		connectionStatus: async () => "ACTIVE",
		execute: async (tool: string, input: { read?: boolean }) => void sent.push({ tool, read: input.read }),
	} as unknown as IntegrationProvider;
	const context = {
		provider,
		accountId: "acct-1",
		appIds: async () => ["gmail"],
		connectors: {
			catalog: async () => [
				{ id: "gmail", connection: { status: "connected" }, permissions: { tools: {}, reads: "auto", writes: "auto" } },
			],
			connectionFor: async () => ({ id: "ca_1", main: true }),
		},
	} as never;
	await executeAppTool("gmail", "GMAIL_FETCH_EMAILS", {}, "automatic", context);
	await executeAppTool("gmail", "GMAIL_SEND_EMAIL", {}, "approved", context);
	expect(sent).toEqual([
		{ tool: "GMAIL_FETCH_EMAILS", read: true },
		{ tool: "GMAIL_SEND_EMAIL", read: false },
	]);
});
