// A short, soft two-note sound when a bot finishes answering while this window is in the background (the owner's
// choice in Settings, General). Made on the page with Web Audio; nothing is downloaded.
let context: AudioContext | undefined;

export function playReplySound(): void {
	try {
		context ??= new AudioContext();
		const now = context.currentTime;
		for (const [index, frequency] of [660, 880].entries()) {
			const tone = context.createOscillator();
			const gain = context.createGain();
			tone.type = "sine";
			tone.frequency.value = frequency;
			const start = now + index * 0.12;
			gain.gain.setValueAtTime(0, start);
			gain.gain.linearRampToValueAtTime(0.08, start + 0.02);
			gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3);
			tone.connect(gain).connect(context.destination);
			tone.start(start);
			tone.stop(start + 0.32);
		}
	} catch {
		// No sound where the page may not play one.
	}
}
