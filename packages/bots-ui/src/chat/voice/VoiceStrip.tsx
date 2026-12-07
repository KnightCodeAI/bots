// Adapted from dusk bot (https://github.com/DuskBotAI/duskbot), src/components/ComposerVoiceStrip.tsx, used with its
// maintainer's permission; see THIRD-PARTY-NOTICES.md. Copyright 2026 dusk bot.
// What the message box shows while the owner talks to it: a live waveform, and "Listening…" or "Transcribing…".
import { useEffect, useRef } from "react";

const BAR = 2;
const GAP = 2;
const STEP = BAR + GAP;
/** A new bar enters this often; between bars the row glides by fractions of a step. */
const SAMPLE_MS = 60;

const motionReduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** Bars scroll in from the right at the voice's loudness; with reduced motion they stand still and only their strength
 * follows the voice. While nothing is heard yet, a low steady pulse says it is listening. */
export function VoiceWaveform({ levels }: { levels?: (listener: (level: number) => void) => () => void }) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	useEffect(() => {
		const canvas = canvasRef.current;
		const context = canvas?.getContext("2d");
		if (!canvas || !context) return;
		const reduced = motionReduced();
		let width = 0;
		let height = 0;
		let bars: number[] = [];
		let ink = "";
		const size = () => {
			ink = getComputedStyle(canvas).color;
			const ratio = window.devicePixelRatio || 1;
			width = canvas.clientWidth;
			height = canvas.clientHeight;
			canvas.width = Math.max(1, Math.round(width * ratio));
			canvas.height = Math.max(1, Math.round(height * ratio));
			context.setTransform(ratio, 0, 0, ratio, 0, 0);
			const count = Math.ceil(width / STEP) + 2;
			bars = bars.length >= count ? bars.slice(-count) : [...Array<number>(count - bars.length).fill(0), ...bars];
		};
		size();
		const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(size);
		resize?.observe(canvas);
		let target = 0;
		let level = 0;
		let heard = false;
		const off = levels?.((next) => {
			heard = true;
			target = Math.max(target, next);
		});
		const started = performance.now();
		let lastSample = started;
		let frame = 0;
		const draw = (now: number) => {
			frame = requestAnimationFrame(draw);
			if (!heard) target = 0.12 + 0.06 * Math.sin((now - started) / 260);
			// Quick to rise, slower to fall, like a meter.
			level += (target - level) * (target > level ? 0.55 : 0.18);
			target *= 0.82;
			if (now - lastSample >= SAMPLE_MS) {
				lastSample = now;
				bars.push(level);
				bars.shift();
			}
			context.clearRect(0, 0, width, height);
			context.fillStyle = ink;
			const glide = reduced ? 0 : Math.min(1, (now - lastSample) / SAMPLE_MS) * STEP;
			if (reduced) context.globalAlpha = 0.35 + 0.65 * Math.min(1, level * 1.4);
			for (let i = 0; i < bars.length; i += 1) {
				const value = reduced ? 0.3 + 0.12 * Math.sin(i * 1.7) : bars[i]!;
				const barHeight = Math.max(BAR, Math.min(height, value * height * 1.25));
				const x = width - (bars.length - i) * STEP + STEP - glide;
				if (x < -BAR || x > width) continue;
				const y = (height - barHeight) / 2;
				context.beginPath();
				if (context.roundRect) context.roundRect(x, y, BAR, barHeight, BAR / 2);
				else context.rect(x, y, BAR, barHeight);
				context.fill();
			}
			context.globalAlpha = 1;
		};
		frame = requestAnimationFrame(draw);
		return () => {
			cancelAnimationFrame(frame);
			off?.();
			resize?.disconnect();
		};
	}, [levels]);
	return <canvas ref={canvasRef} aria-hidden="true" className="kb-voice-wave" />;
}

/** The strip in the message box's place while dictating. */
export function VoiceStrip({
	phase,
	levels,
}: {
	phase: "listening" | "finishing";
	levels?: (listener: (level: number) => void) => () => void;
}) {
	const said = phase === "finishing" ? "Transcribing…" : "Listening…";
	return (
		<div className="kb-voice-strip" data-voice={phase} data-ref="voice-strip">
			<VoiceWaveform {...(levels ? { levels } : {})} />
			<span className="kb-voice-strip__said">{said}</span>
			<span role="status" className="kb-visually-hidden">
				{said}
			</span>
		</div>
	);
}
