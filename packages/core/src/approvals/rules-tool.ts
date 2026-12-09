import { defineTool, type ToolRegistration } from "@knightcode/durable";
import { lit, obj, opt, str, union } from "@knightcode/schema";
import { type Gate, gateResult } from "../actions/action-tools.ts";

export const RULES_ACTION = "approvals.rules";
export const RULES_MAX = 4000;

const text = (value: string, isError = false) => ({
	output: [{ type: "text" as const, text: value }],
	...(isError ? { isError } : {}),
});

export function rulesTool(deps: {
	gate: Gate;
	read(): Promise<string>;
	check?(tool: string, target?: string): Promise<string>;
}): ToolRegistration {
	return defineTool({
		name: "my_rules",
		description:
			"The owner's lasting approval rules, in their own words, for every bot, chat and routine. show reads them. change proposes the whole new text (keep the rules they did not ask to change, word for word) when the owner asks you to add, change or remove a rule; they see it before and after and allow it. check says what the owner's approval settings would do now with one of your tools (tool: its name, such as send_email or an app tool; target: a recipient or repository): run, ask first and why, or be refused. check runs nothing.",
		deferred: true,
		parameters: obj({
			action: union([lit("show"), lit("change"), lit("check")]),
			rules: opt(str({ description: "For change: all the rules as they should read" })),
			tool: opt(str({ description: "For check: one of your tools by name" })),
			target: opt(str({ description: "For check: who or what it acts on (an email address, owner/repo)" })),
		}),
		execute: async (args) => {
			const before = (await deps.read()).trim();
			if (args.action === "show") return text(before ? `The owner's rules:\n${before}` : "The owner has no rules yet.");
			if (args.action === "check") {
				if (!deps.check) return text("Checking is not available here.", true);
				if (!args.tool?.trim()) return text("Say which of your tools to check.", true);
				return text(await deps.check(args.tool.trim(), args.target?.trim() || undefined));
			}
			const after = (args.rules ?? "").trim();
			if (after.length > RULES_MAX) return text(`Rules are at most ${RULES_MAX} characters.`, true);
			if (after === before) return text("Those are the rules already; nothing to change.");
			return gateResult(
				await deps.gate(
					{
						tool: RULES_ACTION,
						title: after ? "Change your approval rules" : "Remove your approval rules",
						target: "rules",
						args: { before, rules: after },
						change: { before: before || "(no rules)", after: after || "(no rules)" },
					},
					{ alwaysAsk: true },
				),
			);
		},
	}) as ToolRegistration;
}
