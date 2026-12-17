import { GITHUB_EVENTS, type RoutineRunEntry, type RoutineRunSource } from "@heygofer/protocol";

export const ROUTINE_RUN_ENTRY = "bots.routine-run";

export type RoutineRunData = {
	routineId: string;
	requestId?: string;
	name: string;
	source: RoutineRunSource;
	appId?: string;
	title: string;
};

export type RoutineRunShown = Pick<RoutineRunEntry, "routineId" | "name" | "source" | "title" | "prompt"> &
	Partial<Pick<RoutineRunEntry, "appId" | "event">>;

const OPENING = /^Routine "[\s\S]+?" is running now: /;
const LATE = /\n\(This scheduled run is \d+ minutes late;[^)]*\)$/;
const FENCE = /^~~~ outside text from .+? \((?:data|data to work on)[^)]*\)$/;

export function routineRunShown(text: string, data: RoutineRunData): RoutineRunShown {
	const opening = OPENING.exec(text);
	const rest = opening ? text.slice(opening[0].length) : text;
	const at = rest.indexOf("\n\n~~~ outside text from ");
	const prompt = (at >= 0 ? rest.slice(0, at) : rest).replace(LATE, "").trim();
	const event =
		at >= 0
			? rest
					.slice(at + 2)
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
		prompt,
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
