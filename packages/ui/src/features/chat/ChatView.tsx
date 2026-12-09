import { getPrefs, usePref } from "../../framework/prefs.ts";
import { type Bot, type ConversationView, previewLine } from "@bots/protocol";
import {
	ArrowDown,
	AtSign,
	BookOpen,
	CalendarClock,
	ChevronRight,
	Pause,
	Plug,
	RotateCcw,
	Sparkles,
	Users,
} from "../../primitives/icons/index.ts";
import { BUILT_IN_COMMANDS, commandWords } from "./commands.ts";
import { ChatNotice, useChatNotice } from "./ChatNotice.tsx";
import { giveAllBots } from "../../shared/models/all-bots-model.ts";
import { Button } from "../../primitives/Button.tsx";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import {
	BotAvatar,
	EMOJI_REACTIONS,
	threadState,
	useAvatarReaction,
	useMoment,
} from "../../primitives/avatar/BotAvatar.tsx";
import type { AvatarState } from "../../primitives/avatar/sequencer.ts";
import { PageStage } from "../pages/PageStage.tsx";
import { navigate, setViewParam, useViewParam } from "../../framework/routes.ts";
import type { ThreadTarget } from "../../client/socket.ts";
import { BOTS, INBOX, useBots, useConversation, useResource, useStore } from "../../client/store.ts";
import { ChatHistory, type HistoryMessage } from "./ChatHistory.tsx";
import { Composer, type Draft, type Suggestion } from "./Composer.tsx";
import { ExchangeHeader, ExchangeSheet } from "./Exchange.tsx";
import { confirmSpend } from "../../client/spend.ts";
import type { ChatActions } from "./Message.tsx";
import { Transcript } from "./Transcript.tsx";
import { PinnedMenu, usePinAction, usePins } from "./PinnedMenu.tsx";
import { blankBot, firstTasks } from "./BotIntro.tsx";
import { AnswerSend } from "../../shared/rich/AnswerCard.tsx";
import { uploadPicked } from "../../client/upload.ts";
import { clipToBase64 } from "./voice/recorder.ts";
import { heardIn, useVoicePrefs } from "../../framework/voice-prefs.ts";
import { sayAloud } from "./voice/say.ts";
import { LiveCallBar } from "./voice/LiveCallBar.tsx";
import { VoiceCallBar } from "./voice/VoiceCallBar.tsx";
import { ModelPicker, useModels } from "../../shared/models/ModelPicker.tsx";
import { answeringInRoutine, chatOnly, repliesAfter, runOfLastAnswer } from "../routines/conversation.ts";
import { openRoutineConversation, RoutineHeader, RoutineSheet } from "../routines/RoutineConversation.tsx";

export interface ChatViewProps {
	bot: Bot;
	paneOpen: boolean;
}

export function ChatView({ bot, paneOpen }: ChatViewProps) {
	const target = useMemo(() => ({ botId: bot.id }), [bot.id]);
	const view = useConversation(target);
	const [isTyping, onType] = useMoment();
	const [isUploading, setUploading] = useState(false);
	const [reaction, react] = useAvatarReaction();
	const exchange = useViewParam("exchange");
	const routineParam = useViewParam("routine");
	const routine = exchange ? null : routineParam;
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
	const quietPill = useRef<string | undefined>(undefined);
	if (exchange || routine) quietPill.current = bot.id;
	else if (quietPill.current !== bot.id) quietPill.current = undefined;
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
								key={bot.id}
								type="button"
								className="kb-identity kb-identity--details"
								data-quiet={quietPill.current === bot.id ? "" : undefined}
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
						<RoutineSheet bot={bot} routineId={routine} view={view} />
					) : undefined
				}
			/>
		</>
	);
}

export function Thread({
	target,
	view,
	name,
	botId,
	below,
	tail,
	cover,
	onType,
	onUploading,
	onReact,
	routineId,
	intro,
	placeholder,
	extraActions,
}: {
	target: ThreadTarget;
	view: ConversationView | undefined;
	name: string;
	botId?: string;
	below?: ReactNode;
	tail?: ReactNode;
	cover?: ReactNode;
	onType?: () => void;
	onUploading?: (isUploading: boolean) => void;
	onReact?: (state: AvatarState) => void;
	routineId?: string;
	intro?: ReactNode;
	placeholder?: string;
	extraActions?: Partial<ChatActions>;
}) {
	const store = useStore();
	const { notice, offline, notify, dismiss } = useChatNotice();
	const dictate = useMemo(
		() => async (clip: Uint8Array) =>
			(
				await store.api.transcribeVoice({
					audio: clipToBase64(clip),
					mime: "audio/wav",
					...heardIn(botId),
				})
			).text,
		[store, botId],
	);
	const { data } = useBots();
	const bots = useMemo(() => new Map((data?.bots ?? []).map((b) => [b.id, b])), [data]);
	const self = botId ? bots.get(botId) : undefined;
	const mentions = useMentions(botId);
	const { data: skillList } = useResource(`skills:${botId ?? "all"}`, (api) => api.listSkills({ botId }));
	const skills = useMemo<Suggestion[]>(
		() => [
			...(botId && "botId" in target
				? BUILT_IN_COMMANDS.map((command) => ({
						id: `command-${command.name}`,
						label: command.name,
						detail: command.detail,
						kind: "Command",
						icon: command.name === "setup" ? <RotateCcw size={14} /> : <BookOpen size={14} />,
						insert: `/${command.name}`,
					}))
				: []),
			...(skillList?.skills ?? []).map((s) => ({
				id: s.id,
				label: s.name,
				detail: s.description,
				kind: "Skill",
				icon: <Sparkles size={14} />,
				insert: `/${s.name}`,
			})),
		],
		[skillList, botId, target],
	);
	const [context, setContext] = useState<{
		replyTo?: { id: string; text: string };
		quote?: string;
		text?: string;
		nonce: number;
	}>();
	const [setupNext, setSetupNext] = useState(false);
	useEffect(() => setSetupNext(false), [botId]);
	const entry = useViewParam("entry");
	const pinIds = new Set(usePins(botId && "botId" in target ? botId : undefined).map((pin) => pin.entryId));
	const pin = usePinAction(botId && "botId" in target ? botId : undefined);
	const openPage = useViewParam("page");
	const [pageOpenedAt, setPageOpenedAt] = useState(0);
	useEffect(() => setPageOpenedAt(Date.now()), [openPage]);
	const transcript = useRef<HTMLDivElement>(null);
	const [historyOpen, setHistoryOpen] = useState(false);
	const [calling, setCalling] = useState(false);
	const liveCalls = useVoicePrefs(botId).call === "live";
	const [turnsThisCall, setTurnsThisCall] = useState(false);
	useEffect(() => {
		if (!calling) setTurnsThisCall(false);
	}, [calling]);
	useEffect(() => setHistoryOpen(false), [botId]);
	const [atBottom, setAtBottom] = useState(true);
	const jumpToLatest = () =>
		transcript.current?.scrollTo({
			top: transcript.current.scrollHeight,
			behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
		});
	const refreshBots = () => store.reload(BOTS);
	const pausedBot = botId && bots.get(botId)?.paused ? bots.get(botId) : undefined;
	const resume = async (bot: Bot) => {
		await store.api.resumeBot({ botId: bot.id });
		refreshBots();
	};

	const actions: ChatActions = {
		answer: (entryId, value) => {
			store.socket.answer(target, entryId, value);
			onReact?.("approving");
		},
		connectApp: (appId) => navigate({ name: "connectors", appId }),
		answerApproval: async (approval, decision) => {
			let passkey: unknown;
			if (approval.action.spend && decision !== "deny") {
				passkey = await confirmSpend(approval);
				if (passkey === undefined)
					return notify({
						text: "Purchase not approved",
						detail: "The passkey check did not finish.",
						tone: "warning",
					});
			}
			const result = await store.api.answerApproval({
				id: approval.id,
				decision,
				...(passkey === undefined ? {} : { passkey }),
			});
			store.reload(INBOX);
			refreshBots();
			if (result.result === "expired")
				notify({ text: "That approval expired", detail: "Ask the bot to try again.", tone: "warning", bot: self });
			else if (result.result === "changed")
				notify({ text: "The action changed", detail: "This approval no longer applies.", tone: "warning", bot: self });
			else if (result.result === "full")
				notify({
					text: "Your Always allow list is full",
					detail: "It holds 200 rules. Remove some in Settings, Approvals, or choose Allow for just this once.",
					tone: "warning",
				});
			else if (decision !== "deny") onReact?.("approving");
		},
		botName: (id) => bots.get(id)?.name ?? name,
		openApprovalSettings: () => navigate({ name: "settings", section: "approvals" }),
		takeControl: (entryId) =>
			botId && navigate(`/bots/${encodeURIComponent(botId)}/computer?control=1&handoff=${encodeURIComponent(entryId)}`),
		openComputer: () => botId && navigate(`/bots/${encodeURIComponent(botId)}/computer`),
		prepared: {
			load: (id) => store.api.getPrepared({ id }),
			control: async (id, action, minutes) => {
				const work = await store.api.controlPrepared({ id, action, ...(minutes !== undefined ? { minutes } : {}) });
				store.reload(INBOX);
				return work;
			},
		},
		undoSettings: (entryId) => botId && void store.api.undoSettingsChange({ botId, entryId }).then(refreshBots),
		saveSkillDraft: (entryId, draft) =>
			botId &&
			void store.api.saveSkillDraft({ botId, entryId, ...draft }).then(() => {
				notify({ text: `Saved the skill "${draft.name}"`, tone: "success", bot: self, mood: "proud" });
				onReact?.("proud");
			}),
		discardSkillDraft: (entryId) => botId && void store.api.discardSkillDraft({ botId, entryId }),
		answerSecret: (entryId, answer) => botId && void store.api.answerSecretRequest({ botId, entryId, ...answer }),
		runSetup: (skill) => store.socket.submit(target, `/${skill}`),
		stopCoding: (runId) => botId && void store.api.stopCodingRun({ botId, runId }),
		testSkillDraft: (draft) => store.socket.submit(target, `Run these steps once, as a test:\n\n${draft.content}`),
		addDraftToRoutine: (draft) =>
			botId && navigate(`/bots/${encodeURIComponent(botId)}/routines/new?skill=${encodeURIComponent(draft.name)}`),
		appAction: async (entryId, action) => {
			if (!botId) throw new Error("This panel is not in a bot's chat.");
			const answer = await store.api.appAction({ botId, entryId, action });
			if (answer.approval)
				notify({
					text: "Approve it in the chat",
					detail: "The panel asked to run a tool.",
					bot: self,
					mood: "waiting",
				});
		},
		panelUrl: async (entryId) => {
			if (!botId) throw new Error("This panel is not in a bot's chat.");
			return store.api.getPanelUrl({ botId, entryId });
		},
		react: (entryId, emoji) => {
			const felt = EMOJI_REACTIONS[emoji];
			if (felt) onReact?.(felt);
			if ("botId" in target) void store.api.react({ botId: target.botId, entryId, emoji });
			else void store.api.reactInGroup({ groupId: target.groupId, entryId, emoji });
		},
		reply: (entry) => setContext({ replyTo: { id: entry.id, text: previewLine(entry.text, 300) }, nonce: Date.now() }),
		quote: (text) => setContext({ quote: text.slice(0, 500), nonce: Date.now() }),
		draft: (text) => setContext({ text, nonce: Date.now() }),
		...("botId" in target && !routineId
			? {
					setup: (text?: string) => {
						if (text === undefined) {
							setSetupNext(true);
							return setContext({ nonce: Date.now() });
						}
						if (botId && "botId" in target) text = commandWords(text) ?? text;
						const id = store.socket.submit(target, text, { setup: true });
						setPending((p) => ({
							after: p ? p.after : sent.at(-1)?.id,
							rows: [...(p?.rows ?? []), { id, text, at: Date.now() }],
						}));
					},
				}
			: {}),
		readAloud: (entry) =>
			void sayAloud(store.api, entry.id, entry.text, entry.botId ?? botId).then(
				(read) => read || notify({ text: "Nothing in it to read aloud" }),
				(error: unknown) =>
					notify({
						text: "Couldn’t read it aloud",
						detail: error instanceof Error ? error.message : undefined,
						tone: "warning",
					}),
			),
		...("botId" in target ? { retry: (entryId: string) => store.socket.retry(target, entryId) } : {}),
		...(pin
			? {
					pin: (message, pinned) => {
						void pin(message, pinned).then(() => notify({ text: pinned ? "Pinned" : "Unpinned", tone: "success" }));
					},
					pinned: (entryId) => pinIds.has(entryId),
				}
			: {}),
		...extraActions,
	};

	const send = async (text: string, draft: Draft) => {
		if (draft.files.length > 0) onUploading?.(true);
		const attachments = await Promise.all(
			draft.files.map(async (file) => (await uploadPicked(store.api, file, { kind: "attachment", botId })).id),
		).finally(() => onUploading?.(false));
		if (botId && "botId" in target) text = commandWords(text) ?? text;
		const id = store.socket.submit(target, text, {
			attachments: attachments.length ? attachments : undefined,
			replyTo: draft.replyTo?.id,
			quote: draft.quote,
			...(routineId ? { routineId } : {}),
			...(setupNext && text ? { setup: true } : {}),
		});
		if (text) setSetupNext(false);
		if (text)
			setPending((p) => ({
				after: p ? p.after : sent.at(-1)?.id,
				rows: [...(p?.rows ?? []), { id, text, at: Date.now() }],
			}));
	};

	const streamReplies = usePref("streamReplies");
	const modelInComposer = usePref("modelInComposer");
	const chatBot = botId ? bots.get(botId) : undefined;
	const callBot = "botId" in target && !routineId && !openPage && pausedBot === undefined ? chatBot : undefined;
	const composerModel =
		modelInComposer && chatBot ? (
			<ModelPicker
				thinking
				value={chatBot.model}
				dataRef="composer-model"
				forAllBots={(model) =>
					void giveAllBots(store, data?.bots ?? [], model).then((count) =>
						notify({ text: "All bots use this model now", detail: `${count} changed.`, tone: "success" }),
					)
				}
				onChange={(model) => {
					if (!model) return;
					void store.api
						.updateBot({ botId: chatBot.id, model })
						.then(refreshBots)
						.catch(() =>
							notify({ text: "The model did not change", detail: "Try again.", tone: "error", bot: chatBot }),
						);
				}}
			/>
		) : undefined;
	const sent: HistoryMessage[] = (view?.entries ?? []).flatMap((e) =>
		e.kind === "message" && e.role === "user" ? [{ id: e.id, text: e.text }] : [],
	);
	const [pending, setPending] = useState<PendingSends>();
	const unconfirmed = pending ? unconfirmedSends(sent, pending) : [];
	useEffect(() => {
		if (pending && unconfirmed.length === 0) setPending(undefined);
	}, [pending, unconfirmed.length]);
	useEffect(() => store.socket.onError(() => setPending(undefined)), [store]);
	const shown: ConversationView | undefined =
		view && unconfirmed.length
			? {
					...view,
					entries: [
						...view.entries,
						...unconfirmed.map((row) => ({
							kind: "message" as const,
							id: `pending:${row.id}`,
							role: "user" as const,
							text: row.text,
							createdAt: row.at,
						})),
					],
				}
			: view;
	return (
		<>
			{cover}
			<div inert={cover !== undefined} style={{ display: "contents" }}>
				{openPage ? (
					<PageStage pageId={openPage} onClose={() => setViewParam("page", null)} />
				) : (
					<AnswerSend.Provider value={(text) => void send(text, { files: [] })}>
						<Transcript
							view={streamReplies || !shown ? shown : withoutStreaming(shown)}
							bots={bots}
							botId={botId}
							botName={name}
							actions={actions}
							focus={entry}
							tail={
								tail ?? (
									<Working
										view={view}
										bot={botId ? bots.get(botId) : undefined}
										onStop={() => store.socket.stop(target)}
									/>
								)
							}
							scrollerRef={transcript}
							onAtBottom={setAtBottom}
							intro={intro}
						/>
					</AnswerSend.Provider>
				)}
				{!openPage && (
					<ChatHistory
						open={historyOpen}
						messages={sent}
						scroller={transcript}
						color={botId ? bots.get(botId)?.avatar.color : undefined}
						onClose={() => setHistoryOpen(false)}
					/>
				)}
				{below}
				{calling && callBot && liveCalls && !turnsThisCall ? (
					<LiveCallBar bot={callBot} onEnd={() => setCalling(false)} onTakeTurns={() => setTurnsThisCall(true)} />
				) : calling && callBot ? (
					<VoiceCallBar
						bot={callBot}
						view={view}
						onSend={(words) => void send(words, { files: [] })}
						onEnd={() => setCalling(false)}
					/>
				) : (
					<Composer
						placeholder={
							setupNext && chatBot
								? `Tell ${chatBot.name} what you'd like help with`
								: (placeholder ?? `Message ${name}`)
						}
						running={view?.running ?? false}
						onSend={(text, draft) => void send(text, draft)}
						onStop={() => store.socket.stop(target)}
						blocked={pausedBot !== undefined}
						model={composerModel}
						mentions={mentions}
						skills={skills}
						context={context}
						shareFor={botId}
						history={
							openPage
								? undefined
								: { open: historyOpen, count: sent.length, onToggle: () => setHistoryOpen((o) => !o) }
						}
						onTeach={botId ? () => navigate(`/bots/${encodeURIComponent(botId)}/computer?teach=1`) : undefined}
						suggestions={
							"botId" in target &&
							botId &&
							!routineId &&
							view &&
							view.entries.length === 0 &&
							bots.get(botId) &&
							!blankBot(bots.get(botId)!)
								? firstTasks(bots.get(botId)!)
								: undefined
						}
						onType={onType}
						dictate={dictate}
						onCall={callBot ? () => setCalling(true) : undefined}
						color={chatBot?.avatar.color}
						above={
							offline || notice ? (
								<ChatNotice notice={notice} offline={offline} onDismiss={dismiss} />
							) : pausedBot ? (
								<PausedBar bot={pausedBot} onResume={() => void resume(pausedBot)} />
							) : openPage ? (
								<PageActivity view={view} since={pageOpenedAt} bot={botId ? bots.get(botId) : undefined} />
							) : atBottom ? undefined : (
								<button
									type="button"
									className="kb-jump"
									aria-label="Jump to latest"
									data-ref="jump-to-latest"
									onClick={jumpToLatest}
								>
									<ArrowDown size={18} strokeWidth={2} />
								</button>
							)
						}
					/>
				)}
			</div>
		</>
	);
}

function PausedBar({ bot, onResume }: { bot: Bot; onResume: () => void }) {
	return (
		<div className="kb-page-activity kb-page-activity--status" role="status" data-ref="paused-bar">
			<Pause size={16} />
			<span className="kb-page-activity__text" style={{ flex: 1 }}>
				{bot.name} is paused. Nothing new starts until you resume it.
			</span>
			<Button size="sm" variant="primary" onClick={onResume}>
				Resume
			</Button>
		</div>
	);
}

function withoutStreaming(view: ConversationView): ConversationView {
	return { ...view, entries: view.entries.filter((entry) => !(entry.kind === "message" && entry.streaming)) };
}

function PageActivity({ view, since, bot }: { view: ConversationView | undefined; since: number; bot?: Bot }) {
	const latest = view?.entries.findLast(
		(entry) => entry.kind === "message" && entry.role === "assistant" && (entry.streaming || entry.createdAt >= since),
	);
	const text = latest?.kind === "message" ? previewLine(latest.text, 500) : "";
	if (!view?.running && !text) return null;
	return (
		<button
			type="button"
			className="kb-page-activity"
			aria-live="polite"
			title="Show in chat"
			data-ref="page-activity"
			onClick={() => setViewParam("page", null)}
		>
			{bot && (
				<span className="kb-page-activity__avatar" data-avatar-box="">
					<BotAvatar bot={bot} state={threadState(view)} size={20} />
				</span>
			)}
			<span className={`kb-page-activity__text${!text ? " kb-shimmer" : ""}`}>
				{text || `${bot?.name ?? "The bot"} is working on it`}
			</span>
		</button>
	);
}

const THINKING = ["Thinking it through", "Mulling it over", "Putting it together"];
const pickThinking = () => THINKING[Math.floor(Math.random() * THINKING.length)]!;

function useHeldText(text: string, live: boolean, hold = 1200): string {
	const [shown, setShown] = useState(text);
	const since = useRef(performance.now());
	if (!live && shown !== text) setShown(text);
	useEffect(() => {
		if (text === shown) return;
		const timer = setTimeout(
			() => {
				since.current = performance.now();
				setShown(text);
			},
			Math.max(0, since.current + hold - performance.now()),
		);
		return () => clearTimeout(timer);
	}, [text, shown, hold]);
	return shown;
}

export const SLOW_START_MS = 20_000;

function useSlowStart(view: ConversationView | undefined): boolean {
	const running = view?.running ?? false;
	const startedAt = useRef<number | undefined>(undefined);
	const seen = useRef(0);
	if (!running) startedAt.current = undefined;
	else if (startedAt.current === undefined) {
		startedAt.current = Date.now();
		seen.current = view?.entries.length ?? 0;
	}
	const answered =
		Boolean(view?.activity) ||
		(view?.entries ?? []).slice(seen.current).some((entry) => !(entry.kind === "message" && entry.role === "user"));
	const [slow, setSlow] = useState(false);
	useEffect(() => {
		if (!running || answered) {
			setSlow(false);
			return;
		}
		const timer = setTimeout(() => setSlow(true), Math.max(0, startedAt.current! + SLOW_START_MS - Date.now()));
		return () => clearTimeout(timer);
	}, [running, answered]);
	return running && !answered && slow;
}

function Working({ view, bot, onStop }: { view: ConversationView | undefined; bot?: Bot; onStop?: () => void }) {
	const last = view?.entries.at(-1);
	const running = view?.running ?? false;
	const slow = useSlowStart(view);
	const models = useModels();
	const model = bot?.model
		? (models.find((option) => option.provider === bot.model!.provider && option.modelId === bot.model!.modelId)
				?.name ?? bot.model.modelId)
		: "The model";
	const [thinking, setThinking] = useState(pickThinking);
	useEffect(() => {
		if (!running) setThinking(pickThinking());
	}, [running]);
	const named = useRef<string | undefined>(undefined);
	if (!running) named.current = undefined;
	else if (view?.activity) named.current = view.activity;
	const label = useHeldText(named.current ?? thinking, running);
	if (!view?.running || (last?.kind === "message" && last.streaming && getPrefs().streamReplies)) return null;
	if (last?.kind === "routine-run" && last.status === "running" && last.label === label) return null;
	const state = threadState(view);
	return (
		<>
			<div className="kb-activity-mark" role="status" data-ref="working">
				{bot && (
					<span className="kb-activity-mark__avatar" data-avatar-box="">
						<BotAvatar bot={bot} state={state === "thinking" || state === undefined ? "working" : state} size={28} />
					</span>
				)}
				<span className="kb-activity-mark__label kb-shimmer">{label}</span>
			</div>
			{slow && (
				<div className="kb-slow-start" role="status" data-ref="slow-start">
					<span>{model} hasn't started answering. It may be busy.</span>
					<span className="kb-slow-start__actions">
						{onStop && (
							<Button size="sm" variant="secondary" onClick={onStop}>
								Stop
							</Button>
						)}
						{bot && (
							<Button
								size="sm"
								variant="secondary"
								onClick={() => navigate(`/bots/${encodeURIComponent(bot.id)}/settings`)}
							>
								Change model
							</Button>
						)}
					</span>
				</div>
			)}
		</>
	);
}

function useMentions(currentBot: string | undefined): Suggestion[] {
	const { data } = useBots();
	const { data: routines } = useResource("routines:all", (api) => api.listRoutines({}));
	const { data: catalog } = useResource("catalog", (api) => api.listCatalog({}));
	return useMemo(() => {
		const list: Suggestion[] = [];
		for (const bot of data?.bots ?? [])
			if (bot.id !== currentBot && !bot.archived)
				list.push({
					id: `bot:${bot.id}`,
					label: bot.name,
					detail: bot.purpose,
					kind: "Bot",
					icon: <BotAvatar bot={bot} size={16} />,
					insert: `@${bot.name}`,
				});
		for (const group of data?.groups ?? [])
			list.push({
				id: `group:${group.id}`,
				label: group.name,
				detail: `${group.memberIds.length} bots`,
				kind: "Group",
				icon: <Users size={14} />,
				insert: `@${group.name}`,
			});
		for (const routine of routines?.routines ?? [])
			if (routine.botId === currentBot)
				list.push({
					id: `routine:${routine.id}`,
					label: routine.name,
					detail: routine.active ? "on" : "paused",
					kind: "Routine",
					icon: <CalendarClock size={14} />,
					insert: `@${routine.name}`,
				});
		for (const app of catalog?.entries ?? [])
			if (app.connection)
				list.push({
					id: `app:${app.id}`,
					label: app.name,
					detail: app.connection.status === "connected" ? "connected" : "needs auth",
					kind: "App",
					icon: <Plug size={14} />,
					insert: `@${app.name}`,
				});
		if (list.length === 0)
			list.push({ id: "none", label: "everyone", kind: "Everyone", icon: <AtSign size={14} />, insert: "@everyone" });
		return list;
	}, [data, routines, catalog, currentBot]);
}

export type PendingSends = { after?: string; rows: { id: string; text: string; at: number }[] };

export function unconfirmedSends(sent: readonly { id: string }[], pending: PendingSends): PendingSends["rows"] {
	const at = pending.after === undefined ? -1 : sent.findIndex((message) => message.id === pending.after);
	const arrived = pending.after !== undefined && at < 0 ? sent.length : sent.length - (at + 1);
	return pending.rows.slice(arrived);
}
