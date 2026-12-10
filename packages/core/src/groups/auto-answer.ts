export interface RouteMember {
	id: string;
	name: string;
	purpose?: string;
}

export const ROUTE_CONTEXT = 6;

export function routePrompt(
	members: readonly RouteMember[],
	recent: readonly { author: string; text: string }[],
	text: string,
): { system: string; user: string } {
	const system = [
		"You are the router of a group chat between the owner and their bots. For the owner's new message, pick the one bot best placed to answer it: the one whose job fits it, or the one the owner is plainly carrying on a conversation with.",
		"The bots:",
		...members.map((member) => `- ${member.name}${member.purpose ? `: ${member.purpose}` : ""}`),
		"Answer with the bot's name and nothing else. When no bot clearly fits, answer LEAD.",
	].join("\n");
	const clip = (said: string) => (said.length > 400 ? `${said.slice(0, 400)}…` : said);
	const user = [
		...(recent.length
			? ["Recent messages:", ...recent.slice(-ROUTE_CONTEXT).map((m) => `${m.author}: ${clip(m.text)}`), ""]
			: []),
		"The owner's new message:",
		clip(text),
	].join("\n");
	return { system, user };
}

export function routedMember(answer: string, members: readonly RouteMember[]): string | undefined {
	const said = answer
		.trim()
		.replace(/^[@"'`*\s]+|[."'`*!\s]+$/g, "")
		.toLowerCase();
	if (!said || said === "lead") return undefined;
	const exact = members.find((member) => member.name.toLowerCase() === said);
	if (exact) return exact.id;
	const words = (name: string) =>
		new RegExp(`(^|[^\\p{L}\\p{N}])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^\\p{L}\\p{N}])`, "iu");
	const named = members.filter((member) => words(member.name).test(said));
	return named.length === 1 && said.length <= 80 ? named[0]!.id : undefined;
}
