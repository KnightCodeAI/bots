// A bot's chat screen: its header, and its thread with the exchange or routine conversation that can cover it.
import { useMoment } from "../framework/hooks.ts";
import { useBots, useConversation } from "../client/store.ts";
import { Thread } from "../features/chat/Thread.tsx";
import { ExchangeHeader, ExchangeSheet } from "../features/chat/Exchange.tsx";
import { PinnedMenu } from "../features/chat/PinnedMenu.tsx";
import { answeringInRoutine, chatOnly, repliesAfter, runOfLastAnswer } from "../features/routines/conversation.ts";
import { RoutineHeader, RoutineSheet, openRoutineConversation } from "./RoutineConversation.tsx";
import { navigate, useViewParam } from "../framework/routes.ts";
import { BotAvatar, threadState, useAvatarReaction } from "../primitives/avatar/BotAvatar.tsx";
import { ChevronRight } from "../primitives/icons/index.ts";
import type { Bot } from "@bots/protocol";
import { useMemo, useState } from "react";

export interface ChatViewProps {
	bot: Bot;
	paneOpen: boolean;
}

/** The middle column for one bot. */
export function ChatView({ bot, paneOpen }: ChatViewProps) {
	const target = useMemo(() => ({ botId: bot.id }), [bot.id]);
	const view = useConversation(target);
	const [isTyping, onType] = useMoment();
	const [isUploading, setUploading] = useState(false);
	const [reaction, react] = useAvatarReaction();
	// A bot-to-bot row opened: the exchange covers the chat until it is closed. A routine's conversation does the same.
	const exchange = useViewParam("exchange");
	const routineParam = useViewParam("routine");
	const routine = exchange ? null : routineParam;
	// The chat shows each run as one line; what was said in a routine's conversation stays there, and so does the
	// bot's work answering it.
	const chatView = useMemo(
		() => view && { ...view, entries: chatOnly(view.entries), running: view.running && !answeringInRoutine(view) },
		[view],
	);
	const runActions = useMemo(() => {
		const entries = view?.entries ?? [];
		const answers = runOfLastAnswer(entries);
		return {
			openRoutine: (routineId: string) => openRoutineConversation(routineId),
			routineReplies: (entryId: string) => repliesAfter(entries, entryId),
			runAnswered: (entryId: string) => {
				const runId = answers.get(entryId);
				const run = runId ? entries.find((entry) => entry.id === runId) : undefined;
				return run?.kind === "routine-run" ? run : undefined;
			},
		};
	}, [view]);
	const { data: botList } = useBots();
	const bots = useMemo(() => new Map((botList?.bots ?? []).map((b) => [b.id, b])), [botList]);
	// The pill pops in when a chat opens, but not when an exchange closes: the exchange tail has already shrunk back
	// into this bot's pill, so it is the same pill (as in the reference). Stays set until another bot's chat opens.
	const [quietPill, setQuietPill] = useState<string | undefined>(undefined);
	const quiet = exchange || routine ? bot.id : quietPill === bot.id ? quietPill : undefined;
	if (quiet !== quietPill) setQuietPill(quiet);
	// Waiting on the user outranks everything; then the user's upload, the bot's turn, and the user typing.
	const thread = threadState(view);
	const state =
		thread === "blocked" || thread === "waiting"
			? thread
			: isUploading
				? "uploading"
				: (thread ?? (isTyping ? "listening" : undefined));
	return (
		<>
			<header className="kb-toolbar" data-ref="toolbar">
				{exchange ? (
					<ExchangeHeader bot={bot} entryId={exchange} bots={bots} />
				) : routine ? (
					<RoutineHeader bot={bot} routineId={routine} />
				) : (
					<div role="group" data-ref="chat-header" style={{ display: "flex", justifyContent: "center", minWidth: 0 }}>
						<span role="heading" aria-level={1} aria-label={bot.name} style={{ display: "flex", minWidth: 0 }}>
							<button
								// Keyed by bot: opening another chat mounts a new pill, which pops in (shell.css).
								key={bot.id}
								type="button"
								className="kb-identity kb-identity--details"
								data-quiet={quiet === bot.id ? "" : undefined}
								aria-label="View conversation details"
								aria-expanded={paneOpen}
								data-ref="header-identity"
								onClick={() => navigate({ name: "bot", botId: bot.id, pane: paneOpen ? "closed" : "details" })}
							>
								<span className="kb-identity__avatar" data-ref="header-avatar" data-avatar-box="">
									<BotAvatar bot={bot} state={state} reaction={reaction} size={24} />
								</span>
								<span className="kb-identity__name" data-ref="header-name">
									{bot.name}
								</span>
								<span className="kb-identity__chevron" aria-hidden="true">
									<ChevronRight size={14} strokeWidth={2} />
								</span>
							</button>
							<PinnedMenu botId={bot.id} botName={bot.name} />
						</span>
					</div>
				)}
			</header>
			{/* Keyed by bot: a draft, its reply and its files never carry over to another conversation. */}
			<Thread
				key={bot.id}
				target={target}
				view={chatView}
				name={bot.name}
				botId={bot.id}
				onType={onType}
				onUploading={setUploading}
				onReact={react}
				extraActions={runActions}
				cover={
					exchange ? (
						<ExchangeSheet botId={bot.id} entryId={exchange} bots={bots} />
					) : routine ? (
						// One sheet across routines: moving from one routine's conversation to another changes what it holds,
						// never shows the chat underneath for a frame (RoutineSheet fades the new content in).
						<RoutineSheet bot={bot} routineId={routine} view={view} />
					) : undefined
				}
			/>
		</>
	);
}
