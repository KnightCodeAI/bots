import type { Rule } from "./entities.ts";

export function siteHost(value: string): string {
	const text = value.trim().toLowerCase();
	try {
		return new URL(/^[a-z][a-z0-9+.-]*:\/\//.test(text) ? text : `https://${text}`).hostname;
	} catch {
		return text;
	}
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function ruleApplies(
	rule: Pick<Rule, "kind" | "value" | "target" | "botId">,
	action: { tool: string; target?: string; botId?: string },
): boolean {
	if (rule.botId !== undefined && rule.botId !== action.botId) return false;
	if (rule.kind === "tool")
		return (
			rule.value.trim() === action.tool &&
			(rule.target === undefined || (action.target !== undefined && same(rule.target, action.target)))
		);
	return action.target !== undefined && action.target.trim() !== "" && siteHost(action.target) === siteHost(rule.value);
}

export function ruleText(rule: Pick<Rule, "kind" | "value" | "target">): string {
	return rule.kind === "tool" && rule.target ? `${rule.value} to ${rule.target}` : rule.value;
}
