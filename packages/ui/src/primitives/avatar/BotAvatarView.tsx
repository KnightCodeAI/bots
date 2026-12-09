// A bot's avatar: its shape as a little 3D body in its palette colour, with eyes, animated for the bot's state.
import type { AvatarColorName, AvatarShape } from "@bots/protocol";
import { useId, useRef } from "react";
import { useResolvedTheme } from "../../framework/theme.ts";
import { avatarColors } from "../../framework/tokens/tokens.ts";
import type { AvatarOptions, AvatarReaction } from "../../framework/avatar/driver.ts";
import { useAvatarDriver } from "../../framework/avatar/use-avatar.ts";
import type { Body } from "../../framework/avatar/motion.ts";
import type { AvatarState } from "../../framework/avatar/sequencer.ts";

export { AVATAR_STATES, type AvatarState, STATE_GROUPS } from "../../framework/avatar/sequencer.ts";

/** The engine body each named shape draws. */
export const SHAPE_BODIES: Record<AvatarShape, Body> = {
	blob: "sphere",
	pebble: "pebble",
	bean: "bean",
	egg: "egg",
	squircle: "squircle",
	tablet: "tablet",
	capsule: "capsule",
	cylinder: "cylinder",
	hex: "hex",
	gem: "gem",
	crystal: "crystal",
	wedge: "wedge",
	shield: "shield",
	dome: "dome",
	arch: "arch",
	cloud: "cloud",
	teardrop: "teardrop",
	leaf: "leaf",
	square: "square",
	sparkle: "sparkle",
	clover: "clover",
	flower: "starFlower",
	heart: "heartChubby",
	house: "house",
	star: "star6",
};

export interface BotAvatarViewProps {
	shape: AvatarShape;
	color: AvatarColorName;
	state?: AvatarState;
	/** Rendered size in CSS pixels. */
	size: number;
	className?: string;
	/** Plays the state's motion. By default every state but idle plays; idle rests and blinks now and then. */
	isPlaying?: boolean;
	/** A state played once before returning to `state`; see `useAvatarReaction`. */
	reaction?: AvatarReaction;
	/** Turns toward the pointer while it hovers. */
	isFollowingPointer?: boolean;
	/** Where hovering counts: the nearest ancestor matching this selector (read once at mount), else the avatar. */
	pointerArea?: string;
	/** Bounces when clicked. */
	isInteractive?: boolean;
	/** Includes a silhouette-following selection ring for the avatar picker. */
	hasOutline?: boolean;
	/** A body colour that overrides `color`, for marks on a fixed (theme-independent) background. */
	ink?: string;
}

/** Draws one avatar. Marked `data-avatar` so screenshot comparisons can leave it out. */
export function BotAvatarView({
	shape,
	color,
	state = "idle",
	size,
	className,
	isPlaying,
	reaction,
	isFollowingPointer = true,
	pointerArea,
	isInteractive = true,
	hasOutline = false,
	ink,
}: BotAvatarViewProps) {
	const theme = useResolvedTheme();
	const id = `kb-avatar-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
	const host = useRef<HTMLSpanElement>(null);
	const options: AvatarOptions = {
		id,
		body: SHAPE_BODIES[shape],
		state,
		ink: ink ?? avatarColors[theme][color],
		size,
		isPlaying,
		reaction,
		isFollowingPointer,
		pointerArea,
		isInteractive,
		hasOutline,
	};
	useAvatarDriver(host, options);

	return (
		<span
			ref={host}
			data-avatar=""
			className={className}
			aria-hidden
			style={{
				display: "inline-block",
				position: "relative",
				verticalAlign: "middle",
				width: size,
				height: size,
				lineHeight: 0,
			}}
		/>
	);
}
