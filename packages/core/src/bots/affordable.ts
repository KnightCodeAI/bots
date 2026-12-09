import {
	type AssistantMessage,
	type AssistantMessageEvent,
	type AssistantMessageEventStream,
	createAssistantMessageEventStream,
	type MutableModels,
} from "@knightcode/ai";

const AFFORD = /can only afford (\d+)/i;
const MIN_TOKENS = 256;

export function affordableTokens(message: string | undefined): number | undefined {
	const tokens = Number(AFFORD.exec(message ?? "")?.[1]);
	if (!Number.isFinite(tokens)) return undefined;
	const asked = Math.floor(tokens * 0.9);
	return asked >= MIN_TOKENS ? asked : undefined;
}

function retried(start: (maxTokens?: number) => AssistantMessageEventStream): AssistantMessageEventStream {
	const out = createAssistantMessageEventStream();
	void (async () => {
		const held: AssistantMessageEvent[] = [];
		let passing = false;
		for await (const event of start()) {
			if (passing) {
				out.push(event);
				continue;
			}
			if (event.type === "error") {
				const fit = affordableTokens(event.error.errorMessage);
				if (fit) {
					for await (const again of start(fit)) out.push(again);
					out.end();
					return;
				}
			}
			if (event.type === "start") {
				held.push(event);
				continue;
			}
			for (const early of held.splice(0)) out.push(early);
			passing = true;
			out.push(event);
		}
		for (const early of held.splice(0)) out.push(early);
		out.end();
	})().catch(() => out.end());
	return out;
}

async function completed(
	first: Promise<AssistantMessage>,
	again: (maxTokens: number) => Promise<AssistantMessage>,
): Promise<AssistantMessage> {
	const reply = await first;
	const fit = reply.stopReason === "error" ? affordableTokens(reply.errorMessage) : undefined;
	return fit ? again(fit) : reply;
}

export function affordable<T extends MutableModels>(models: T): T {
	return new Proxy(models, {
		get(target, prop, receiver) {
			const asking = <O extends object | undefined>(options: O, maxTokens?: number) =>
				(maxTokens ? { ...options, maxTokens } : options) as O;
			if (prop === "stream")
				return ((model, context, options) =>
					retried((max) => target.stream(model, context, asking(options, max)))) as T["stream"];
			if (prop === "streamSimple")
				return ((model, context, options) =>
					retried((max) => target.streamSimple(model, context, asking(options, max)))) as T["streamSimple"];
			if (prop === "complete")
				return ((model, context, options) =>
					completed(target.complete(model, context, options), (max) =>
						target.complete(model, context, asking(options, max)),
					)) as T["complete"];
			if (prop === "completeSimple")
				return ((model, context, options) =>
					completed(target.completeSimple(model, context, options), (max) =>
						target.completeSimple(model, context, asking(options, max)),
					)) as T["completeSimple"];
			const value = Reflect.get(target, prop, receiver);
			return typeof value === "function" ? value.bind(target) : value;
		},
	});
}
