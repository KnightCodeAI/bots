import { type ApprovalSettings, type Rule, ruleText } from "@heygofer/protocol";
import type { Sql } from "@heygofer/ports";
import { markOnboarding } from "../account/account.ts";
import { recordSecurityEvent } from "../account/audit.ts";
import { readDoc, updateDoc } from "../account/docs.ts";

const APPROVALS = (): ApprovalSettings => ({ mode: "ask", allow: [], block: [] });

export const LIST_RULES_MAX = 200;
const MODE_NAME = { ask: "Ask", auto: "Auto-Review", never: "Never ask" } as const;

export function approvalSettings(sql: Sql, accountId: string): Promise<ApprovalSettings> {
	return readDoc(sql, accountId, "approvals", APPROVALS);
}

export async function updateApprovalSettings(
	sql: Sql,
	accountId: string,
	patch: Partial<ApprovalSettings>,
): Promise<ApprovalSettings> {
	await markOnboarding(sql, accountId, "approvals");
	const before = await approvalSettings(sql, accountId);
	const once = (rules: Rule[]) => rules.filter((rule, i) => rules.findIndex((other) => key(other) === key(rule)) === i);
	const after = await updateDoc(sql, accountId, "approvals", APPROVALS, (settings) => ({
		...settings,
		...patch,
		...(patch.allow ? { allow: once(patch.allow) } : {}),
		...(patch.ask ? { ask: once(patch.ask) } : {}),
		...(patch.block ? { block: once(patch.block) } : {}),
	}));
	const log = (text: string) => recordSecurityEvent(sql, accountId, { kind: "approvals", text });
	if (after.mode !== before.mode)
		await log(`Approval mode changed from ${MODE_NAME[before.mode]} to ${MODE_NAME[after.mode]}`);
	if ((after.rules ?? "").trim() !== (before.rules ?? "").trim())
		await log(after.rules?.trim() ? "Approval rules changed" : "Approval rules removed");
	for (const [list, label] of [
		["allow", "Always allow"],
		["ask", "Always ask"],
		["block", "Block"],
	] as const) {
		const had = new Set((before[list] ?? []).map(key));
		const has = new Set((after[list] ?? []).map(key));
		for (const rule of after[list] ?? []) if (!had.has(key(rule))) await log(`Added ${ruleText(rule)} to ${label}`);
		for (const rule of before[list] ?? [])
			if (!has.has(key(rule))) await log(`Removed ${ruleText(rule)} from ${label}`);
	}
	return after;
}

const key = (rule: Rule) => `${rule.kind}:${rule.value}:${rule.target?.trim().toLowerCase() ?? ""}:${rule.botId ?? ""}`;
