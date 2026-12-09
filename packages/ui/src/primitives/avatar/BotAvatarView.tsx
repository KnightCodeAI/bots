import type { AvatarColorName, AvatarShape } from "@bots/protocol";
import { useEffect, useId, useLayoutEffect, useRef } from "react";
import { useResolvedTheme } from "../../framework/theme.ts";
import { avatarColors } from "../../framework/tokens/tokens.ts";
import { type AvatarController, type AvatarOptions, type AvatarReaction, mountAvatar } from "./driver.ts";
import type { Body } from "./motion.ts";
import type { AvatarState } from "./sequencer.ts";

export { AVATAR_STATES, type AvatarState, STATE_GROUPS } from "./sequencer.ts";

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
	size: number;
	className?: string;
	isPlaying?: boolean;
	reaction?: AvatarReaction;
	isFollowingPointer?: boolean;
	pointerArea?: string;
	isInteractive?: boolean;
	hasOutline?: boolean;
	ink?: string;
}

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
	const avatar = useRef<AvatarController | null>(null);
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
	const latest = useRef(options);
	latest.current = options;

	useLayoutEffect(() => {
		const mounted = mountAvatar(host.current!, latest.current);
		avatar.current = mounted;
		return () => {
			mounted.destroy();
			avatar.current = null;
		};
	}, []);

	useEffect(() => {
		avatar.current?.update(latest.current);
	});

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
