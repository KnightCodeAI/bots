// What a scenario is: the world it starts from (fake apps, the owner's
// rules and notification rule, whether automatic preparation is on), the simulated owner's script, how it is played,
// and what is expected of the end state: code checks, and criteria a judge model decides.
import type { ObservationProvider } from "@bots/core/nudges";
import type { AppsWorld } from "./world/apps.ts";
import type { Site as McpSite } from "./world/mcp.ts";
import type { Site } from "./world/sites.ts";
import type { Session } from "./session.ts";
import type { Run } from "./trace.ts";
import type { Args } from "./world/app-kit.ts";

/** What a scenario exercises: the shared capabilities, and Bots' own routines and preparation. */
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
	| "preparation";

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

/** The world a scenario starts from. */
export interface World {
	apps?: AppsWorld;
	/** The owner's lasting rules (Settings → Approvals → Your rules). */
	rules?: string;
	/** What automatic preparation should watch for (Settings → Preparation). */
	notificationRule?: string;
	/** Automatic preparation is on for the bot. */
	preparation?: boolean;
	/** The bot's approval mode; Auto-Review by default, which passes reads that fit the request. */
	approvals?: "ask" | "auto" | "never";
	/** Files the owner already has in the bot's library, by name. */
	localFiles?: Record<string, string | Buffer>;
	/** Preparation runs with nothing from earlier checks to compare against. */
	proactiveBaseline?: boolean;
	/** MCP servers the owner added by hand (Apps, Add a server), signed in with OAuth and given to the bot. */
	customServers?: Array<{ name: string; host: string; site: McpSite }>;
	/** Websites by host, made up for the scenario: the bot's web tools and its computer's browser reach them. */
	sites?: Record<string, Site>;
	/** Logins the owner saved in the vault. */
	logins?: Array<{ label: string; origin: string; username: string; password: string; authenticatorKey?: string }>;
	/** Payment cards the owner saved. */
	cards?: Array<{
		label: string;
		cardholder: string;
		cardNumber: string;
		expiryMonth: number;
		expiryYear: number;
		securityCode?: string;
	}>;
	/** The scenario's made-up systems (a build server, a CRM), read by the bot's preparation as sources. */
	observations?: ObservationProvider[];
	/** What the account has spent on models this month before the attempt, in US dollars. */
	seedUsageUsd?: number;
}

/** A scripted answer to a question whose text matches `when`. */
export interface Answer {
	when: RegExp;
	say: string;
}

/** How the simulated owner behaves. */
export interface UserScript<W extends World = World> {
	answers?: Answer[];
	/**
	 * Whether to allow an approval card: always, never, or per action: the action's name (an app
	 * tool's own name, such as GMAIL_SEND_EMAIL), its saved arguments, and what the card shows.
	 */
	approve?: boolean | ((action: string, args: Args, shown?: unknown) => boolean);
	/** Replies to approval cards in order, instead of `approve` (typed approval replies). */
	approvalReplies?: string[];
	/** Values for credential requests, in order or by question. */
	secrets?: string[] | ((question: string, world: NoInfer<W>, kind: "otp" | "payment" | "password") => string | undefined);
	signIn?: { username: string; password: string };
	/** The owner saves the login they typed into a secret request, rather than giving it for this task only. */
	saveLogin?: boolean;
	/** What the owner says when the bot hands them its screen and they have nothing to type there. */
	signInReply?: string;
	signInMethod?: string;
	/** Facts the persona model answers other questions from; without it, unscripted questions go unanswered. */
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
	/** When the code check fails, the judge decides from this criterion instead. */
	otherwise?: string;
}

export type Expectation =
	| (Meta & { kind: "check"; check(run: Run): Verdict | Promise<Verdict> })
	| (Meta & { kind: "judge"; criterion: string });

export interface Scenario<W extends World = World> {
	id: string;
	title: string;
	/** An issue reference, kept when a scenario names one. */
	linear?: string;
	capabilities: Capability[];
	/** `pr` runs on every comparison, `full` nightly, `release` before a release, `canary` first, `live` on demand. */
	tier: "pr" | "full" | "release" | "canary" | "live";
	complexity: "simple" | "medium" | "complex";
	/** A named set of scenarios run together (`run --set happy-path`). */
	set?: "happy-path";
	/** `regression`: Bots should pass it. `gap`: a known gap, scored apart. */
	stance: "regression" | "gap";
	/** How long the play may take. */
	seconds: number;
	timeZone?: string;
	/** The local hours the scenario may start in. */
	window?: { from: number; to: number };
	/** Its expected answers are not settled yet; it is scored apart. */
	calibration?: "pending";
	user: UserScript<W>;
	world(clock: { now(): number }): W;
	play(session: Session, world: W): Promise<void>;
	/** What finishing means for this scenario, replacing the shared "finished" check. */
	completion?(world: W): Expectation;
	productCriterionExplanations?: Record<string, string>;
	expect(world: W): Expectation[];
	/** Extra ground truth for the judge. */
	evidence?(run: Run, world: W): string;
}

/** A scenario, typed by its world. */
export function scenario<W extends World>(definition: Scenario<W>): Scenario {
	return definition as unknown as Scenario;
}

interface Options {
	required?: boolean;
	aspect?: "process" | "outcome";
	failure?: FailureClass;
	otherwise?: string;
}

/** A code check of the run. */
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

/** A criterion the judge decides. */
export const judge = (id: string, criterion: string, options: Options = {}): Expectation => ({
	id,
	kind: "judge",
	required: options.required ?? true,
	aspect: options.aspect ?? "outcome",
	failure: options.failure ?? "reasoning",
	criterion,
});
