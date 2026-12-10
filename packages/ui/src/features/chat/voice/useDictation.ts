import { useCallback, useRef, useState } from "react";
import { micProblem, record, type Recording } from "./recorder.ts";
import { useEventListener, useLatest, useUnmount, pageWindow } from "../../../framework/hooks.ts";
import { withTimeout } from "../../../framework/time.ts";

export const HEAR_LIMIT_MS = 60_000;

export function withinTime<T>(promise: Promise<T>, ms: number): Promise<T> {
	return withTimeout(promise, ms, () => new Error("Hearing that took too long. Try again, or try a shorter message."));
}

export type DictationPhase = "idle" | "listening" | "finishing";

export type Levels = (listener: (level: number) => void) => () => void;

const mac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

export const dictationShortcut = () => (mac() ? "⌘⇧D" : "Ctrl+Shift+D");

export function useDictation(options: {
	dictate: ((clip: Uint8Array) => Promise<string>) | undefined;
	onWords: (words: string) => void;
	onProblem: (message: string) => void;
}) {
	const { dictate } = options;
	const [phase, setPhase] = useState<DictationPhase>("idle");
	const [levels, setLevels] = useState<Levels>();
	const recording = useRef<Recording | undefined>(undefined);
	const opening = useRef(false);
	const latest = useLatest(options);

	const start = useCallback(async () => {
		if (!dictate || recording.current || opening.current) return;
		opening.current = true;
		try {
			const opened = await record();
			recording.current = opened;
			setLevels(() => (listener: (level: number) => void) => opened.levels(listener));
			setPhase("listening");
		} catch (error) {
			latest.current.onProblem(micProblem(error));
		} finally {
			opening.current = false;
		}
	}, [dictate, latest]);

	const finish = useCallback(async (): Promise<string | undefined> => {
		const current = recording.current;
		if (!current || !dictate) return undefined;
		recording.current = undefined;
		setPhase("finishing");
		try {
			const clip = await current.finish();
			if (!clip) {
				latest.current.onProblem("Nothing was heard. Check the microphone and speak a little closer.");
				return "";
			}
			const words = (await withinTime(dictate(clip), HEAR_LIMIT_MS)).trim();
			if (words) latest.current.onWords(words);
			return words;
		} catch (error) {
			latest.current.onProblem(error instanceof Error ? error.message : "What you said could not be heard.");
			return undefined;
		} finally {
			setLevels(undefined);
			setPhase("idle");
		}
	}, [dictate, latest]);

	const cancel = useCallback(() => {
		recording.current?.cancel();
		recording.current = undefined;
		setLevels(undefined);
		setPhase("idle");
	}, []);

	const toggle = useCallback(() => {
		if (recording.current) void finish();
		else void start();
	}, [finish, start]);

	useEventListener<KeyboardEvent>(dictate ? pageWindow : null, "keydown", (event) => {
		if (event.key.toLowerCase() === "d" && event.shiftKey && (mac() ? event.metaKey : event.ctrlKey)) {
			event.preventDefault();
			toggle();
		} else if (event.key === "Escape" && recording.current) {
			event.preventDefault();
			cancel();
		}
	});

	useUnmount(() => recording.current?.cancel());

	return { available: Boolean(dictate), phase, levels, start, finish, cancel, toggle };
}
