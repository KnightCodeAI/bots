// What the message box shows while the owner talks to it: a live waveform, and "Listening…" or "Transcribing…".
import { useRef } from "react";
import { useWaveform } from "../../../framework/waveform.ts";

/** Bars scroll in from the right at the voice's loudness; with reduced motion they stand still and only their strength
 * follows the voice. While nothing is heard yet, a low steady pulse says it is listening. */
export function VoiceWaveform({ levels }: { levels?: (listener: (level: number) => void) => () => void }) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	useWaveform(canvasRef, levels);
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
