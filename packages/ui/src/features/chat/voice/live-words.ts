type Recognition = {
	lang: string;
	continuous: boolean;
	interimResults: boolean;
	onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
	onerror: (() => void) | null;
	onend: (() => void) | null;
	start(): void;
	stop(): void;
	abort(): void;
};

export interface LiveWords {
	latest(): string;
	stop(): void;
}

export function liveWords(lang: string | undefined): LiveWords | undefined {
	const Recognizer =
		(globalThis as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition })
			.SpeechRecognition ?? (globalThis as { webkitSpeechRecognition?: new () => Recognition }).webkitSpeechRecognition;
	if (!Recognizer) return undefined;
	let heard = "";
	let stopped = false;
	let failed = false;
	let recognition: Recognition;
	try {
		recognition = new Recognizer();
		recognition.lang = lang || navigator.language || "en-US";
		recognition.continuous = true;
		recognition.interimResults = true;
		recognition.onresult = (event) => {
			heard = Array.from(event.results, (result) => result[0]?.transcript ?? "")
				.join(" ")
				.replace(/\s+/g, " ")
				.trim();
		};
		recognition.onerror = () => {
			failed = true;
		};
		// The recognizer stops by itself after a while of quiet; it is started again while the turn lasts.
		recognition.onend = () => {
			if (!stopped && !failed)
				try {
					recognition.start();
				} catch {
					failed = true;
				}
		};
		recognition.start();
	} catch {
		return undefined;
	}
	return {
		latest: () => (failed ? "" : heard),
		stop: () => {
			stopped = true;
			try {
				recognition.abort();
			} catch {}
		},
	};
}
