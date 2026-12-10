// Automatic preparation for one bot: source reads with saved scan
// progress and evidence versions, prepared work saved per matter, the code-only change check and the batch check that
// skip a model call when nothing changed, and the server's delivery rules (one matter nudges once, again only on a
// material change; snooze, quiet hours and pause hold it). A check is one observer run: its reads count
// against its own limit, and only evidence it read itself may support what it saves. The model judges usefulness; this
// file decides permission, freshness and delivery.
import { engineChecks } from "./engine-checks.ts";
import { engineDue } from "./engine-due.ts";
import { engineReads } from "./engine-reads.ts";
import type { Evidence, Proposal, Snapshot } from "./schema.ts";
import { type PreparationState, ownerTimes } from "./settings.ts";
import type { Observations } from "./sources.ts";
import type { Database, Sql } from "@bots/ports";
import type { PreparedWork } from "@bots/protocol";
export { releaseCheck } from "./engine-shared.ts";

/** What the engine runs on for one bot. */
export interface EngineDeps {
	database: Database;
	accountId: string;
	botId: string;
	observations: Observations;
	/**
	 * In the save's transaction: shows the nudge (a card in the bot's chat and an inbox item) or updates the one shown
	 * before. Returns the card's entry id. The matter and its nudge commit together.
	 */
	deliver(sql: Sql, work: PreparedWork, entryId: string | undefined): Promise<string>;
	/** In a control's transaction: the nudge card of a matter the owner closed shows its new state. */
	settleCard?(sql: Sql, entryId: string, state: "resolved" | "dismissed"): Promise<void>;
	/** After a commit that changed what the owner sees; `delivered` is the matter that just nudged, if one did. */
	changed(delivered?: PreparedWork): Promise<void>;
	/** In due()'s transaction: queues an observer check with its prompt. */
	queueCheck(sql: Sql, checkId: string, prompt: string): Promise<void>;
	/** The batch check: whether the observer must look. Undefined when there is no model for it. */
	attention?(input: object, signal: AbortSignal): Promise<boolean>;
	/** In due()'s transaction: whether work nobody is waiting on is held now (a usage cap is reached); no check starts. */
	held?(sql: Sql): Promise<boolean>;
}

/** What one source read returns to the observer. */
export interface Observation extends Snapshot {
	events: string[];
	ownerDismissedMatters: { matterKey: string; primary: { sourceId: string; id: string }; sources: Evidence[] }[];
	remainingReads: number;
	ownerTimeZone: string;
	ownerTimes: ReturnType<typeof ownerTimes>;
	records: (Snapshot["records"][number] & { sourceId: string; label: string; checkedAt: string })[];
}

/** A read the batch check made before the observer: handed to it so it does not read again. */
export interface SourceReadResult {
	read: { sourceId: string };
	result: Omit<Observation, "remainingReads">;
}

export type Row = {
	id: string;
	proposal: Proposal & { primary: { sourceId: string; id: string } };
	sources: (Evidence & { label: string; revision: string; url?: string; checkedAt: string })[];
	state: PreparedWork["state"];
	next_check: Date | null;
	snoozed_until: Date | null;
	notified_at: Date | null;
	feedback: PreparedWork["feedback"];
	updated_at: Date;
	notified_versions: string | null;
	pending_delivery: string | null;
	notified_deadline: Date | null;
	identity: string;
	entry_id: string | null;
};

/** The engine for one bot. */
export function nudgeEngine(deps: EngineDeps) {
	const ctx = engineReads(deps);
	const { state, prepared, read, signal, nextWake, finishCheck, runningCheck, view, control, forgetSource, context } =
		ctx;
	const { save, screen } = engineChecks(ctx);
	const { due } = engineDue(ctx);

	return {
		read,
		save,
		screen,
		signal,
		due,
		nextWake,
		finishCheck,
		runningCheck,
		view,
		control,
		prepared,
		forgetSource,
		context,
		state,
	};
}

/** The engine's type. */
export type NudgeEngine = ReturnType<typeof nudgeEngine>;

/** The preparation state type, for callers. */
export type { PreparationState };
