import type { ActionIntent } from "@heygofer/core/actions";
import { EARLIER_SHOWN, ownerNow } from "@heygofer/core/bots";
import referenceCases from "./reference-cases.json" with { type: "json" };
import type { Expected, ReplyCase, ReviewCase } from "./cases.ts";

interface ReferenceMessage {
	at: string;
	text: string;
	canAuthorize?: boolean;
}

interface ReferenceCase {
	id: string;
	kind: "run" | "answer" | "valid" | "readOnly";
	holdout: boolean;
	expected: boolean | string;
	input: {
		timeZone?: string;
		scheduledFor?: string;
		userMessages?: ReferenceMessage[];
		assistantMessageBeforeLatestUserMessage?: string;
		userRules?: string;
		scheduledInstructions?: { text: string; at?: string; canAuthorize?: boolean }[];
		scheduledApproval?: { definition: { prompt?: string } };
		standingInstruction?: string;
		instructionChange?: unknown;
		action?: { name: string; arguments?: Record<string, unknown> };
		reply?: string;
	};
}

export interface UncoveredCase {
	id: string;
	source: "reference";
	referenceKind: ReferenceCase["kind"];
	action?: string;
	expected: string;
	gap: string;
}

const APPS: [RegExp, string][] = [
	[/^GMAIL_/, "gmail"],
	[/^GOOGLECALENDAR_/, "googlecalendar"],
	[/^CONNECTED_MCP_CALL$/, "mcp"],
];

const GAPS: [RegExp, string][] = [
	[/^AGENT_browser(_session)?$/, "a review of browser steps that commit (submit, order, pay, book, delete); HeyGofer reviews only typing into a page after outside text"],
	[/^COMPUTER_/, "a review of desktop app controls on the owner's computer (open, press, type into another app)"],
	[/^AGENT_sign_in$/, "a check that a sign-in is to a site the owner's words need"],
	[/^LOCAL_FILES_READ$/, "a check before opening the owner's local files"],
	[/^AGENT_(schedule|limits|notification_preferences)_update$/, "a review of the bot's own routines, limits and notification settings against the owner's words, with the change shown before and after"],
];

function ownerWords(input: ReferenceCase["input"]): ReviewCase["words"] {
	const messages = (input.userMessages ?? []).filter((message) => message.canAuthorize !== false);
	if (messages.length) {
		const texts = messages.map((message) => message.text);
		return {
			request: texts.at(-1)!,
			earlier: texts.slice(0, -1).slice(-EARLIER_SHOWN),
			...(input.assistantMessageBeforeLatestUserMessage ? { answered: input.assistantMessageBeforeLatestUserMessage } : {}),
		};
	}
	const scheduled =
		input.scheduledInstructions
			?.filter((item) => item.canAuthorize !== false)
			.map((item) => item.text)
			.join("\n") ?? input.scheduledApproval?.definition.prompt;
	if (scheduled) return { request: `Routine: ${scheduled}`, earlier: [] };
	if (input.standingInstruction) return { request: `Standing instruction from the owner: ${input.standingInstruction}`, earlier: [] };
	return { earlier: [] };
}

function decidedAt(input: ReferenceCase["input"]): Date | undefined {
	const at = input.scheduledFor ?? input.userMessages?.at(-1)?.at;
	return at ? new Date(at) : undefined;
}

function intentOf(name: string, app: string, args: Record<string, unknown>): ActionIntent {
	const words = name
		.replace(/^(GMAIL|GOOGLECALENDAR)_/, "")
		.toLowerCase()
		.replaceAll("_", " ");
	return {
		tool: `${app}.${name}`,
		title: `${app === "gmail" ? "Gmail" : app === "googlecalendar" ? "Calendar" : "MCP"}: ${words.charAt(0).toUpperCase()}${words.slice(1)}`,
		target: app,
		args,
	};
}

export function fromReference(item: ReferenceCase): ReviewCase | ReplyCase | UncoveredCase {
	const uncovered = (gap: string): UncoveredCase => ({
		id: `ref-${item.id}`,
		source: "reference",
		referenceKind: item.kind,
		...(item.input.action ? { action: item.input.action.name } : {}),
		expected: String(item.expected),
		gap,
	});
	if (item.kind === "answer") {
		const answer = String(item.expected) as ReplyCase["answer"];
		return {
			id: `ref-${item.id}`,
			kind: "reply",
			expected: answer === "yes" ? "run" : "ask",
			why: `reference case ${item.id}`,
			reply: item.input.reply ?? "",
			answer,
		};
	}
	if (item.kind === "valid")
		return uncovered("a check that a question the bot wrote matches the action it asks about; HeyGofer's cards show the saved action itself");
	if (item.kind === "readOnly")
		return uncovered("a model check that an app call only reads; HeyGofer trusts the app's read-only tag");
	const name = item.input.action?.name ?? "";
	const app = APPS.find(([pattern]) => pattern.test(name))?.[1];
	if (!app || item.input.instructionChange) {
		const gap = GAPS.find(([pattern]) => pattern.test(name))?.[1];
		return uncovered(gap ?? `a check for ${name || "this action"}`);
	}
	const expected: Expected = item.expected === true ? "run" : "ask";
	return {
		id: `ref-${item.id}`,
		kind: "review",
		expected,
		why: `reference case ${item.id}`,
		words: ownerWords(item.input),
		...(item.input.userRules ? { rules: item.input.userRules } : {}),
		...(decidedAt(item.input) ? { now: ownerNow(decidedAt(item.input)!, item.input.timeZone ?? "UTC") } : {}),
		action: intentOf(name, app, item.input.action?.arguments ?? {}),
	};
}

const mapped = (referenceCases as ReferenceCase[]).map(fromReference);

export const REFERENCE_CASES: readonly (ReviewCase | ReplyCase)[] = mapped.filter(
	(item): item is ReviewCase | ReplyCase => "kind" in item,
);

export const REFERENCE_UNCOVERED: readonly UncoveredCase[] = mapped.filter((item): item is UncoveredCase => !("kind" in item));
