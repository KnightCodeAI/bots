// The look of who has the bot's screen, drawn over it (its frame's screen box) and never taking a click: the WebGL
// effect of agent-effect.ts, fed the mode and the bot's pointer. Where WebGL is missing, a CSS edge glow and wash stand
// in. It draws only while something shows or changes, and not in a hidden tab.
import { useRef } from "react";
import { type BotCursor as Cursor, cursorKey } from "../../client/cursor.ts";
import { useStore } from "../../client/store.ts";
import { type ControlMode, useAgentEffect } from "../../framework/agent-effect.ts";

export function AgentLayer({ botId, mode, compact }: { botId: string; mode: ControlMode; compact?: boolean }) {
	const store = useStore();
	const canvas = useRef<HTMLCanvasElement>(null);
	const fine = compact ?? false;
	const drawn = useAgentEffect(canvas, {
		mode,
		fine,
		pointer: () => store.peek<Cursor>(cursorKey(botId)),
		key: botId,
	});

	return (
		<div
			className="kb-agent"
			data-mode={mode}
			data-compact={fine || undefined}
			data-gl={drawn || undefined}
			aria-hidden="true"
		>
			<span className="kb-agent__tint" />
			<canvas ref={canvas} className="kb-agent__canvas" />
			<span className="kb-agent__glow" />
		</div>
	);
}
