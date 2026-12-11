import { RecordMark, X } from "../../primitives/icons/index.ts";
import { useState } from "react";
import { useStore } from "../../client/store.ts";
import { type Recording, recordingTime, startRecording, stopRecording } from "./teach.ts";
import { useInterval } from "../../framework/hooks.ts";

export function TeachBanner({
	botId,
	name,
	onStarted,
	onDismiss,
}: {
	botId: string;
	name: string;
	onStarted: () => void;
	onDismiss: () => void;
}) {
	const store = useStore();
	const [starting, setStarting] = useState(false);
	return (
		<div className="kb-teach-banner">
			<span className="kb-teach-banner__text">
				Record yourself doing a task. {name} learns the steps and can run them again on its own.
			</span>
			<button
				type="button"
				className="kb-teach-record"
				disabled={starting}
				onClick={() => {
					setStarting(true);
					void startRecording(store, botId)
						.then(onStarted)
						.finally(() => setStarting(false));
				}}
			>
				<RecordMark />
				Start recording
			</button>
			<button type="button" className="kb-teach-dismiss" aria-label="Dismiss" onClick={onDismiss}>
				<X size={16} strokeWidth={1.75} aria-hidden="true" />
			</button>
		</div>
	);
}

export function RecordingBar({
	recording,
	name,
	onSaved,
}: {
	recording: Recording;
	name: string;
	onSaved: () => void;
}) {
	const store = useStore();
	const time = useElapsed(recording.startedAt);
	return (
		<div className="kb-teach-recording">
			<div className="kb-teach-recording__bar">
				<span className="kb-teach-recording__text" role="status">
					{name} is watching and learning
				</span>
				<button
					type="button"
					className="kb-teach-stop"
					aria-label="Stop and save recording"
					onClick={() => {
						void stopRecording(store, recording, true);
						onSaved();
					}}
				>
					<StopMark />
					{time}
				</button>
				<button
					type="button"
					className="kb-teach-discard"
					aria-label="Discard recording"
					onClick={() => void stopRecording(store, recording, false)}
				>
					<X size={16} strokeWidth={1.75} aria-hidden="true" />
				</button>
			</div>
		</div>
	);
}

export function useElapsed(startedAt: number): string {
	const [now, setNow] = useState(() => Date.now());
	useInterval(() => setNow(Date.now()), 1000);
	return recordingTime(startedAt, now);
}

function StopMark() {
	return (
		<svg width={14} height={14} viewBox="0 0 14 14" aria-hidden="true">
			<rect x={3} y={3} width={8} height={8} rx={1.5} fill="currentColor" />
		</svg>
	);
}
