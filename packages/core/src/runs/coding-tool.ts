import { defineTool, type ToolRegistration } from "@knightcode/durable";
import { obj, opt, str } from "@knightcode/schema";
import { END_TURN, type Gate, gateMessage } from "../actions/action-tools.ts";
import { ASKED_OWNER } from "../threads/model-reply.ts";
import { parseRepo } from "./coding-runs.ts";
import { titleFor } from "./run-script.ts";

export interface CodingToolDeps {
	problem(repo: string): Promise<string | undefined>;
	gate: Gate;
	started(actionId: string): string | undefined;
}

export function codingTool(deps: CodingToolDeps): ToolRegistration {
	const say = (value: string, isError = false) => ({
		output: [{ type: "text" as const, text: value }],
		...(isError ? { isError } : {}),
	});
	return defineTool({
		name: "start_coding_task",
		description:
			"Have KnightCode, a coding agent, change code in a GitHub repository on your computer; you then open a pull request in your own name. `repo` is owner/name. `task` must say everything to do: KnightCode cannot ask questions. The owner's approval rules apply. You hear back when the pull request is open.",
		deferred: true,
		parameters: obj({
			repo: str({ description: "owner/name" }),
			task: str(),
			base: opt(str({ description: "Branch to start from; the repository's default branch when left out" })),
			title: opt(str({ description: "The pull request's title: short, like a commit subject" })),
		}),
		execute: async (args) => {
			const repo = parseRepo(args.repo);
			if (!repo) return say("That is not a GitHub repository; give it as owner/name.", true);
			const task = args.task.trim();
			if (task.length < 12)
				return say("Say in full what KnightCode should change; it cannot ask questions while it works.", true);
			const base = args.base?.trim();
			if (base !== undefined && !/^[A-Za-z0-9._/-]{1,200}$/.test(base)) return say("That is not a branch name.", true);
			const problem = await deps.problem(repo);
			if (problem) return say(problem, true);
			const result = await deps.gate({
				tool: "coding.run",
				title: `Open a pull request in ${repo}: ${titleFor(task)}`,
				target: repo,
				args: {
					repo,
					task: task.slice(0, 8000),
					...(base ? { base } : {}),
					...(args.title?.trim() ? { title: args.title.trim().slice(0, 120) } : {}),
				},
			});
			if (result.decision === "ask")
				return {
					...say(
						`A card asks the owner to allow it. KnightCode starts once they do, and you hear back when the pull request is open. ${ASKED_OWNER}`,
					),
					control: END_TURN,
				};
			if (result.decision === "refuse") return say(gateMessage(result).text, true);
			const started = deps.started(result.actionId);
			return started ? say(started) : say(gateMessage(result).text, true);
		},
	}) as ToolRegistration;
}
