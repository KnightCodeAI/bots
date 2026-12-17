import { GITHUB_EVENTS, type RoutineRunEntry, type RoutineRunSource } from "@heygofer/protocol";

export const ROUTINE_RUN_ENTRY = "bots.routine-run";
export const ROUTINE_READS_HEADER = "[The latest reports of the routines this one reads from:";

export type RoutineRunData = {
	routineId: string;
	requestId: string;
	name: string;
	source: RoutineRunSource;
	appId?: string;
	title: string;
	prompt: string;
};

export type RoutineRunShown = Pick<RoutineRunEntry, "routineId" | "name" | "source" | "title" | "prompt"> &
	Partial<Pick<RoutineRunEntry, "appId" | "event">>;

const FENCE = /^~~~ outside text from .+? \((?:data|data to work on)[^)]*\)$/;

export function routineRunShown(text: string, data: RoutineRunData): RoutineRunShown {
	const prefix = `Routine "${data.name}" is running now: ${data.prompt}`;
	const rest = text.startsWith(prefix) ? text.slice(prefix.length) : text;
	const at = rest.indexOf("\n\n~~~ outside text from ");
	const raw = at >= 0 ? rest.slice(at + 2) : "";
	const readsAt = raw.indexOf(`\n\n${ROUTINE_READS_HEADER}`);
	const block = readsAt >= 0 ? raw.slice(0, readsAt) : raw;
	const event = block
		? block
				.split("\n")
				.filter((line) => !FENCE.test(line) && line !== "~~~")
				.join("\n")
				.trim()
		: undefined;
	return {
		routineId: data.routineId,
		name: data.name,
		source: data.source,
		title: data.title,
		prompt: data.prompt.trim(),
		...(data.appId ? { appId: data.appId } : {}),
		...(event ? { event } : {}),
	};
}

export function githubTitle(event: string, repo: string, number?: number): string {
	const label = GITHUB_EVENTS.find(([name]) => name === event)?.[1] ?? event;
	const [what, ...verb] = label.split(" ");
	const where = repo ? ` in ${repo}` : "";
	if (number !== undefined && what === "PR") return `PR #${number} ${verb.join(" ")}${where}`;
	return `${label}${number !== undefined ? ` #${number}` : ""}${where}`;
}

export function slackTitle(line: string): string {
	const said = /^(\w+) by (.+?) in (\S*)$/.exec(line);
	if (!said) return "Received a message on Slack";
	const [, kind, who, where] = said;
	const place = where ? ` in ${where}` : "";
	if (kind === "mention") return `${who} mentioned it${place}`;
	if (kind === "reaction") return `${who} reacted${place}`;
	return `${who} posted${place}`;
}
