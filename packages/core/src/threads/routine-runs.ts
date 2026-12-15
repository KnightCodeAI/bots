import { GITHUB_EVENTS, type RoutineRunEntry, type RoutineRunSource } from "@heygofer/protocol";

export const ROUTINE_RUN_ENTRY = "bots.routine-run";

export type RoutineRunData = {
	routineId: string;
	name: string;
	source: RoutineRunSource;
	appId?: string;
	title: string;
};

export type RoutineRunShown = Pick<RoutineRunEntry, "name" | "source" | "title" | "prompt"> &
	Partial<Pick<RoutineRunEntry, "routineId" | "appId" | "event">>;

const OPENING = /^Routine "([\s\S]+?)" is running now: /;
const LATE = /\n\(This scheduled run is \d+ minutes late;[^)]*\)$/;
const FENCE = /^~~~ outside text from (.+?) \((?:data|data to work on)[^)]*\)$/;

export const isRoutineRunText = (text: string): boolean => OPENING.test(text);

export function routineRunShown(text: string, data?: Partial<RoutineRunData>): RoutineRunShown {
	const opening = OPENING.exec(text);
	const rest = opening ? text.slice(opening[0].length) : text;
	const at = rest.indexOf("\n\n~~~ outside text from ");
	const prompt = (at >= 0 ? rest.slice(0, at) : rest).replace(LATE, "").trim();
	const block = at >= 0 ? rest.slice(at + 2) : "";
	const sender = FENCE.exec(block.split("\n", 1)[0] ?? "")?.[1];
	const event = block
		? block
				.split("\n")
				.filter((line) => !FENCE.test(line) && line !== "~~~")
				.join("\n")
				.trim()
		: undefined;
	const name = data?.name ?? opening?.[1] ?? "Routine";
	const guessed = data?.source ? undefined : guessSource(sender, event);
	return {
		name,
		source: data?.source ?? guessed?.source ?? "schedule",
		title: data?.title ?? guessed?.title ?? "Ran on its schedule",
		prompt,
		...(data?.routineId ? { routineId: data.routineId } : {}),
		...((data?.appId ?? guessed?.appId) ? { appId: data?.appId ?? guessed?.appId } : {}),
		...(event ? { event } : {}),
	};
}

function guessSource(
	sender: string | undefined,
	event: string | undefined,
): { source: RoutineRunSource; title: string; appId?: string } | undefined {
	if (!sender) return undefined;
	const mail = /^an email from (.+)$/.exec(sender);
	if (mail) return { source: "email", title: `Received an email from ${mail[1]}` };
	if (sender === "Slack") return { source: "slack", title: slackTitle(event?.split("\n", 1)[0] ?? "") };
	if (sender === "GitHub") {
		const field = (name: string) => new RegExp(`^${name}: (.+)$`, "m").exec(event ?? "")?.[1];
		const number = field("number");
		return {
			source: "github",
			title: githubTitle(field("event") ?? "event", field("repository") ?? "", number ? Number(number) : undefined),
		};
	}
	if (sender.startsWith("a webhook")) return { source: "webhook", title: "Received a webhook" };
	return { source: "app", title: `Received an event from ${sender}`, appId: sender.toLowerCase() };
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
