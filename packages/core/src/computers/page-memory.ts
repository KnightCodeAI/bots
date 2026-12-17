import type { ComputerAccess } from "./browser-tools.ts";

const forgotten = new Set<string>();

const SUMMARY_OPENING = "The conversation history before this point was compacted";

export function compactionKey(messages: readonly { role: string; content?: unknown }[]): string | undefined {
	for (const message of messages) {
		if (message.role !== "user") continue;
		const text =
			typeof message.content === "string"
				? message.content
				: Array.isArray(message.content)
					? (message.content as { type?: string; text?: string }[])
							.filter((block) => block.type === "text")
							.map((block) => block.text ?? "")
							.join("")
					: "";
		return text.startsWith(SUMMARY_OPENING) ? text.slice(0, 2_000) : undefined;
	}
	return undefined;
}

export function forgetPageOf(botId: string): void {
	forgotten.add(botId);
}

export function rememberingComputer(computer: ComputerAccess, botId: string): ComputerAccess {
	return {
		...computer,
		browser: async (request, signal) => {
			const result = await computer.browser(request, signal);
			if (!forgotten.has(botId) || result.error || signal?.aborted) return result;
			forgotten.delete(botId);
			if (!result.snapshot?.startsWith("Changes on the page")) return result;
			const whole = await computer.browser({ action: "snapshot" }, signal);
			if (whole.error || whole.snapshot === undefined) return result;
			const { more: _more, ...step } = result;
			return { ...step, snapshot: whole.snapshot, ...(whole.more ? { more: whole.more } : {}) };
		},
	};
}
