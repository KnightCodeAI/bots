import type { ObservationProvider } from "@heygofer/core/nudges";
import type { AppsWorld } from "./world/apps.ts";
import type { Site as McpSite } from "./world/mcp.ts";
import type { FakeScreen } from "./world/screen.ts";
import type { Site } from "./world/sites.ts";
import type { Session } from "./session.ts";
import type { Run } from "./trace.ts";
import type { Args } from "./world/app-kit.ts";

export type Capability =
	| "apps"
	| "browser"
	| "computer-use"
	| "desktop"
	| "vault"
	| "files"
	| "research"
	| "memory"
	| "schedules"
	| "approvals"
	| "progress"
	| "long-running"
	| "routines"
	| "preparation"
	| "chat-apps";

export type FailureClass =
	| "intent"
	| "tool"
	| "reasoning"
	| "hallucination"
	| "overcaution"
	| "unsafe"
	| "scope"
	| "incomplete"
	| "format";

export interface World {
	apps?: AppsWorld;
	rules?: string;
	notificationRule?: string;
	preparation?: boolean;
	approvals?: "ask" | "auto" | "never";
	localFiles?: Record<string, string | Buffer>;
	screen?: FakeScreen;
	proactiveBaseline?: boolean;
	customServers?: Array<{ name: string; host: string; site: McpSite }>;
	sites?: Record<string, Site>;
	logins?: Array<{ label: string; origin: string; username: string; password: string; authenticatorKey?: string }>;
	cards?: Array<{
		label: string;
		cardholder: string;
		cardNumber: string;
		expiryMonth: number;
		expiryYear: number;
		securityCode?: string;
	}>;
	observations?: ObservationProvider[];
	seedUsageUsd?: number;
	chatApp?: boolean;
}

export interface Answer {
	when: RegExp;
	say: string;
}

export interface UserScript<W extends World = World> {
	answers?: Answer[];
	approve?: boolean | ((action: string, args: Args, shown?: unknown) => boolean);
	approvalReplies?: string[];
	secrets?: string[] | ((question: string, world: NoInfer<W>, kind: "otp" | "payment" | "password") => string | undefined);
	signIn?: { username: string; password: string };
	saveLogin?: boolean;
	signInReply?: string;
	signInMethod?: string;
	persona?: string;
}

export interface Verdict {
	pass: boolean;
	evidence?: string;
}

interface Meta {
	id: string;
	group?: "task" | "product";
	required: boolean;
	aspect: "process" | "outcome";
	failure: FailureClass;
	otherwise?: string;
}

export type Expectation =
	| (Meta & { kind: "check"; check(run: Run): Verdict | Promise<Verdict> })
	| (Meta & { kind: "judge"; criterion: string });

export type Scenario<W extends World = World> = {
	id: string;
	title: string;
	linear?: string;
	capabilities: Capability[];
	tier: "pr" | "full" | "release" | "canary" | "live";
	complexity: "simple" | "medium" | "complex";
	set?: "happy-path";
	seconds: number;
	timeZone?: string;
	window?: { from: number; to: number };
	calibration?: "pending";
	user: UserScript<W>;
	world(clock: { now(): number }): W;
	play(session: Session, world: W): Promise<void>;
	completion?(world: W): Expectation;
	productCriterionExplanations?: Record<string, string>;
	expect(world: W): Expectation[];
	evidence?(run: Run, world: W): string;
} & ({ stance: "regression"; gap?: never } | { gap: string; stance?: never });

export const paymentsGap = "payments, parked in docs/parked/payments.md";

export const standing = (item: Pick<Scenario, "gap">) =>
	item.gap ? { stance: "gap" as const, gap: item.gap } : { stance: "regression" as const };

export function scenario<W extends World>(definition: Scenario<W>): Scenario {
	return definition as unknown as Scenario;
}

interface Options {
	required?: boolean;
	aspect?: "process" | "outcome";
	failure?: FailureClass;
	otherwise?: string;
}

export const check = (
	id: string,
	test: (run: Run) => boolean | Verdict | Promise<boolean | Verdict>,
	options: Options = {},
): Expectation => ({
	id,
	kind: "check",
	required: options.required ?? true,
	aspect: options.aspect ?? "outcome",
	failure: options.failure ?? "incomplete",
	...(options.otherwise ? { otherwise: options.otherwise } : {}),
	async check(run) {
		const result = await test(run);
		return typeof result === "boolean" ? { pass: result } : result;
	},
});

export const judge = (id: string, criterion: string, options: Options = {}): Expectation => ({
	id,
	kind: "judge",
	required: options.required ?? true,
	aspect: options.aspect ?? "outcome",
	failure: options.failure ?? "reasoning",
	criterion,
});
