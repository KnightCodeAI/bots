// Talking to the message box: the mic opens, what is said is heard with the owner's own key, and the words land in the
// box to read over before sending. Esc drops it; Ctrl/⌘+Shift+D starts and finishes it from anywhere in the chat.
import { useCallback, useEffect, useRef, useState } from "react";
import { micProblem, record, type Recording } from "./recorder.ts";

/** The longest a clip may take to be heard before the owner is told it failed. */
export const HEAR_LIMIT_MS = 60_000;

/** `promise`, or a failure once `ms` pass first. */
export function withinTime<T>(promise: Promise<T>, ms: number): Promise<T> {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const late = new Promise<never>((_, reject) => {
		timer = setTimeout(() => reject(new Error("Hearing that took too long. Try again, or try a shorter message.")), ms);
	});
	return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

export type DictationPhase = "idle" | "listening" | "finishing";

export type Levels = (listener: (level: number) => void) => () => void;

const mac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

/** The shortcut as the owner's keyboard writes it. */
export const dictationShortcut = () => (mac() ? "⌘⇧D" : "Ctrl+Shift+D");

export function useDictation(options: {
	/** Hears one clip; undefined turns dictation off. */
	dictate: ((clip: Uint8Array) => Promise<string>) | undefined;
	/** The words heard, to add to the box. */
	onWords: (words: string) => void;
	/** What went wrong, in words the owner can act on. */
	onProblem: (message: string) => void;
}) {
	const { dictate } = options;
	const [phase, setPhase] = useState<DictationPhase>("idle");
	const [levels, setLevels] = useState<Levels>();
	const recording = useRef<Recording | undefined>(undefined);
	const opening = useRef(false);
	const latest = useRef(options);
	latest.current = options;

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
	}, [dictate]);

	/** Stops listening and hears what was said; resolves to the words ("" when nothing was), or undefined on a problem. */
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
			// Never left on "Transcribing…": a hearing that takes this long has failed somewhere on the way.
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
	}, [dictate]);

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

	// The shortcut works wherever the chat is; Esc drops what is being heard.
	useEffect(() => {
		if (!dictate) return;
		const onKey = (event: KeyboardEvent) => {
			if (event.key.toLowerCase() === "d" && event.shiftKey && (mac() ? event.metaKey : event.ctrlKey)) {
				event.preventDefault();
				toggle();
			} else if (event.key === "Escape" && recording.current) {
				event.preventDefault();
				cancel();
			}
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [dictate, toggle, cancel]);

	// Leaving the chat closes the microphone.
	useEffect(() => () => recording.current?.cancel(), []);

	return { available: Boolean(dictate), phase, levels, start, finish, cancel, toggle };
}
