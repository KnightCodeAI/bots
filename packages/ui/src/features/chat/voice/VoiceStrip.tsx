import { useRef } from "react";
import { useWaveform } from "../../../framework/waveform.ts";

export function VoiceWaveform({ levels }: { levels?: (listener: (level: number) => void) => () => void }) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	useWaveform(canvasRef, levels);
	return <canvas ref={canvasRef} aria-hidden="true" className="kb-voice-wave" />;
}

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
