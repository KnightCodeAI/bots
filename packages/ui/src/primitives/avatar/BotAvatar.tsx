import type { Bot, ComputerState, ConversationView } from "@bots/protocol";
import { useCallback, useEffect, useRef, useState } from "react";
import { BotAvatarView, type BotAvatarViewProps } from "./BotAvatarView.tsx";
import type { AvatarReaction } from "./driver.ts";
import type { AvatarState } from "./sequencer.ts";

export function botState(bot: Pick<Bot, "status" | "needsYou">): AvatarState {
	if (bot.status === "sleeping") return "sleeping";
	if (bot.needsYou) return "waiting";
	return bot.status === "working" ? "working" : "idle";
}

const URGENCY: readonly AvatarState[] = [
	"blocked",
	"waiting",
	"streaming",
	"spawning",
	"sending",
	"receiving",
	"thinking",
];

export function threadState(view: ConversationView | undefined, botId?: string): AvatarState | undefined {
	if (!view) return "loading";
	const entries = view.entries;
	const turn = entries.slice(entries.findLastIndex((e) => e.kind === "message" && e.role === "user") + 1);
	const seen = new Set<AvatarState>();
	for (const entry of turn) {
		if (botId != null && (entry.kind === "message" || entry.kind === "card") && entry.botId !== botId) continue;
		if (entry.kind === "message" && entry.streaming) seen.add("streaming");
		if (entry.kind !== "card") continue;
		const card = entry.card;
		if (card.type === "approval" && card.approval.state === "pending") seen.add("waiting");
		if (card.type === "question" && card.answer === undefined) seen.add("waiting");
		if (card.type === "takeover" && (card.state === "requested" || card.state === "active"))
			seen.add(card.state === "requested" ? "blocked" : "waiting");
		if (card.type === "secret-request" && card.state === "open") seen.add("blocked");
		if (card.type === "helper" && card.state === "running") seen.add("spawning");
	}
	if (view.running && botId == null) {
		const last = turn.at(-1);
		if (last?.kind === "bot-message") seen.add(last.direction === "to" ? "sending" : "receiving");
		seen.add("thinking");
	}
	return URGENCY.find((state) => seen.has(state));
}

const COMPUTER_STATES: Record<ComputerState["status"], AvatarState> = {
	off: "sleeping",
	starting: "loading",
	awake: "loading",
	saving: "uploading",
	sleeping: "powering-down",
	restoring: "receiving",
	maintenance: "working",
	error: "failed",
};

export function computerState(computer: ComputerState | undefined): AvatarState {
	return computer?.job ? "progress" : COMPUTER_STATES[computer?.status ?? "starting"];
}

export const EMOJI_REACTIONS: Record<string, AvatarState> = {
	"👍": "approving",
	"❤️": "shy",
	"😂": "laughing",
	"🎉": "celebrate",
	"👀": "curious",
	"🙏": "proud",
};

let reactions = 0;

export function useAvatarReaction(): [AvatarReaction | undefined, (state: AvatarState) => void] {
	const [reaction, setReaction] = useState<AvatarReaction>();
	const react = useCallback((state: AvatarState) => setReaction({ state, key: ++reactions }), []);
	return [reaction, react];
}

export function useMoment(ms = 1500): [boolean, () => void] {
	const [isOn, setOn] = useState(false);
	const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
	useEffect(() => () => clearTimeout(timer.current), []);
	const poke = useCallback(() => {
		setOn(true);
		clearTimeout(timer.current);
		timer.current = setTimeout(() => setOn(false), ms);
	}, [ms]);
	return [isOn, poke];
}

export interface BotAvatarProps extends Omit<BotAvatarViewProps, "shape" | "color" | "state"> {
	bot: Bot;
	state?: AvatarState;
}

export function BotAvatar({ bot, state, reaction, ...props }: BotAvatarProps) {
	const [arrival, react] = useAvatarReaction();
	const unread = useRef(bot.unread);
	useEffect(() => {
		if (bot.unread > unread.current) react("notifying");
		unread.current = bot.unread;
	}, [bot.unread, react]);
	const latest = reaction && (!arrival || reaction.key > arrival.key) ? reaction : arrival;
	if (bot.avatar.imageId)
		return (
			<img
				className="kb-avatar-image"
				src={`/api/files/${encodeURIComponent(bot.avatar.imageId)}/content`}
				alt=""
				draggable={false}
				style={{ width: props.size, height: props.size, borderRadius: "50%", objectFit: "cover", display: "block" }}
			/>
		);
	return (
		<BotAvatarView
			shape={bot.avatar.shape}
			color={bot.avatar.color}
			state={state ?? botState(bot)}
			reaction={latest}
			{...props}
		/>
	);
}
