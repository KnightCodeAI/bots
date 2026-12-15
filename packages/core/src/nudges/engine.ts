import { engineChecks } from "./engine-checks.ts";
import { engineDue } from "./engine-due.ts";
import { engineReads } from "./engine-reads.ts";
import type { Evidence, Proposal, Snapshot } from "./schema.ts";
import { type PreparationState, ownerTimes } from "./settings.ts";
import type { Observations } from "./sources.ts";
import type { Database, Sql } from "@heygofer/ports";
import type { PreparedWork } from "@heygofer/protocol";
export { releaseCheck } from "./engine-shared.ts";

export interface EngineDeps {
	database: Database;
	accountId: string;
	botId: string;
	observations: Observations;
	deliver(sql: Sql, work: PreparedWork, entryId: string | undefined): Promise<string>;
	settleCard?(sql: Sql, entryId: string, state: "resolved" | "dismissed"): Promise<void>;
	changed(delivered?: PreparedWork): Promise<void>;
	queueCheck(sql: Sql, checkId: string, prompt: string): Promise<void>;
	attention?(input: object, signal: AbortSignal): Promise<boolean>;
	held?(sql: Sql): Promise<boolean>;
}

export interface Observation extends Snapshot {
	events: string[];
	ownerDismissedMatters: { matterKey: string; primary: { sourceId: string; id: string }; sources: Evidence[] }[];
	remainingReads: number;
	ownerTimeZone: string;
	ownerTimes: ReturnType<typeof ownerTimes>;
	records: (Snapshot["records"][number] & { sourceId: string; label: string; checkedAt: string })[];
}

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

export type NudgeEngine = ReturnType<typeof nudgeEngine>;

export type { PreparationState };
