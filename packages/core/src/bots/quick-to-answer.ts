// A model that sends nothing at all (no text, thinking or tool call) for a while after a request started is not left
// to hang until its provider gives up minutes later. At 20 seconds (60 when it was asked to think hard, since some
// providers think in silence) the run is asked what to do: with a backup model to go to, the request ends as an error
// that says so, and the run's usual backup step carries on with the next model; without one, the chat says the model
// is slow and the request keeps waiting. Silence after the first output is the stuck guard's business.
import {
	type AssistantMessage,
	type AssistantMessageEvent,
	type AssistantMessageEventStream,
	createAssistantMessageEventStream,
	type MutableModels,
} from "@knightcode/ai";

/** How long a request may go without any output before the run is asked, and how long when asked to think hard. */
export const FIRST_OUTPUT_MS = 20_000;
export const FIRST_OUTPUT_THINKING_MS = 60_000;

export interface SilentModelWatch {
	/** The model has sent nothing for `waitedMs`: "switch" ends the request so a backup takes over; "wait" keeps it. */
	onSilent(model: { provider: string; id: string; name: string }, waitedMs: number): Promise<"switch" | "wait">;
}

type Model = { provider: string; id: string; name: string; api: string };

const failed = (model: Model, errorMessage: string): AssistantMessage =>
	({
		role: "assistant",
		content: [],
		api: model.api,
		provider: model.provider,
		model: model.id,
		usage: {
			input: 0,
			output: 0,
			cacheRead: 0,
			cacheWrite: 0,
			totalTokens: 0,
			cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
		},
		stopReason: "error",
		errorMessage,
		timestamp: Date.now(),
	}) as AssistantMessage;

function saidAt(event: AssistantMessageEvent, at: number): void {
	if ("partial" in event) event.partial.timestamp = at;
	else if (event.type === "done") event.message.timestamp = at;
	else event.error.timestamp = at;
}

/** `start(signal)` is the request; the stream ends early as an error when the model stays silent and the run switches. */
function watched(
	model: Model,
	waitMs: number,
	watch: SilentModelWatch,
	outer: AbortSignal | undefined,
	start: (signal: AbortSignal) => AssistantMessageEventStream,
): AssistantMessageEventStream {
	const out = createAssistantMessageEventStream();
	const controller = new AbortController();
	const forward = () => controller.abort(outer?.reason);
	if (outer?.aborted) controller.abort(outer.reason);
	else outer?.addEventListener("abort", forward, { once: true });
	let answered = false;
	let ended = false;
	const timer = setTimeout(() => {
		if (answered || ended) return;
		void watch
			.onSilent({ provider: model.provider, id: model.id, name: model.name }, waitMs)
			.then((decision) => {
				if (decision !== "switch" || answered || ended) return;
				ended = true;
				controller.abort(new Error("silent"));
				out.push({
					type: "error",
					reason: "error",
					error: failed(model, `${model.name} sent nothing for ${Math.round(waitMs / 1000)} seconds.`),
				});
				out.end();
			})
			.catch(() => undefined);
	}, waitMs);
	(timer as { unref?: () => void }).unref?.();
	let said: number | undefined;
	void (async () => {
		for await (const event of start(controller.signal)) {
			if (ended) return;
			if (event.type !== "start") {
				answered = true;
				said ??= Date.now();
			}
			if (said !== undefined) saidAt(event, said);
			out.push(event);
		}
		if (!ended) out.end();
	})()
		.catch(() => {
			if (!ended) out.end();
		})
		.finally(() => {
			ended = true;
			clearTimeout(timer);
			outer?.removeEventListener("abort", forward);
		});
	return out;
}

/** `models`, whose streamed requests are watched for a model that sends nothing at all. */
export function quickToAnswer<T extends MutableModels>(models: T, watch: SilentModelWatch): T {
	const waitFor = (options: { reasoning?: string } | undefined) =>
		options?.reasoning === "high" || options?.reasoning === "xhigh" || options?.reasoning === "medium"
			? FIRST_OUTPUT_THINKING_MS
			: FIRST_OUTPUT_MS;
	return new Proxy(models, {
		get(target, prop, receiver) {
			if (prop === "stream" || prop === "streamSimple")
				return ((model: Model, context: unknown, options?: { signal?: AbortSignal; reasoning?: string }) =>
					watched(model, waitFor(options), watch, options?.signal, (signal) =>
						(target[prop] as (...args: unknown[]) => AssistantMessageEventStream)(model, context, {
							...options,
							signal,
						}),
					)) as T[typeof prop];
			const value = Reflect.get(target, prop, receiver);
			return typeof value === "function" ? value.bind(target) : value;
		},
	});
}
