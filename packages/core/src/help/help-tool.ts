import { defineTool } from "@knightcode/durable";
import { obj, opt, str } from "@knightcode/schema";

export type HelpDocs = Record<string, string>;

export function helpTool(docs: HelpDocs) {
	const topics = Object.keys(docs).sort();
	return defineTool({
		name: "help",
		description: `How KnightCode Bots works, for questions about the product itself. Topics: ${topics.join(", ")}.`,
		deferred: true,
		parameters: obj({ topic: opt(str()) }),
		execute: async ({ topic }) => {
			const doc = topic ? docs[topic.toLowerCase().replace(/\.md$/, "")] : undefined;
			const text = doc ?? `Topics: ${topics.join(", ")}. Call help with one of them.`;
			return { output: [{ type: "text" as const, text }] };
		},
	});
}
