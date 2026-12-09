// A bot's chat: the identity pill that toggles the details pane, the transcript, and the composer, wired to the
// socket (send, stop, answer) and the API (approvals, reactions, files, cards).
import type { ThreadTarget } from "../../client/socket.ts";
import { confirmSpend } from "../../client/spend.ts";
import { BOTS, INBOX, useBots, useResource, useStore, useSocketErrors } from "../../client/store.ts";
import { uploadPicked } from "../../client/upload.ts";
import { getPrefs, usePref } from "../../framework/prefs.ts";
import { navigate, setViewParam, useViewParam } from "../../framework/routes.ts";
import { heardIn, useVoicePrefs } from "../../framework/voice-prefs.ts";
import { BotAvatar, EMOJI_REACTIONS, threadState } from "../../primitives/avatar/BotAvatar.tsx";
import type { AvatarState } from "../../framework/avatar/sequencer.ts";
import { Button } from "../../primitives/Button.tsx";
import {
	ArrowDown,
	AtSign,
	BookOpen,
	CalendarClock,
	Pause,
	Plug,
	RotateCcw,
	Sparkles,
	Users,
} from "../../primitives/icons/index.ts";
import { giveAllBots } from "../../shared/models/all-bots-model.ts";
import { ModelPicker, useModels } from "../../shared/models/ModelPicker.tsx";
import { PageStage } from "../../shared/pages/PageStage.tsx";
import { AnswerSend } from "../../shared/rich/AnswerCard.tsx";
import { blankBot, firstTasks } from "./BotIntro.tsx";
import { ChatHistory, type HistoryMessage } from "./ChatHistory.tsx";
import { ChatNotice, useChatNotice } from "./ChatNotice.tsx";
import { BUILT_IN_COMMANDS, commandWords } from "./commands.ts";
import { Composer, type Draft, type Suggestion } from "./Composer.tsx";
import type { ChatActions } from "./Message.tsx";
import { usePinAction, usePins } from "./PinnedMenu.tsx";
import { Transcript } from "./Transcript.tsx";
import { LiveCallBar } from "./voice/LiveCallBar.tsx";
import { clipToBase64 } from "./voice/recorder.ts";
import { sayAloud } from "./voice/say.ts";
import { VoiceCallBar } from "./voice/VoiceCallBar.tsx";
import { type Bot, type ConversationView, previewLine } from "@bots/protocol";
import { type ReactNode, useMemo, useRef, useState } from "react";
import { useDerivedState, usePromise } from "../../framework/hooks.ts";
import { delay } from "../../framework/time.ts";

/** The transcript and composer of any thread; group chats reuse it. */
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
	/** Shown between the transcript and the composer. */
	below?: ReactNode;
	/** The transcript's last row while work goes on, instead of the bot's own (a group's). */
	tail?: ReactNode;
	/** Shown in place of the transcript and composer (an open bot exchange); the draft is kept underneath. */
	cover?: ReactNode;
	/** Called on every keystroke in the composer. */
	onType?: () => void;
	/** Called as attachments start and finish uploading. */
	onUploading?: (isUploading: boolean) => void;
	/** Called with how the bot takes something the user did (an approval, an answer, an emoji). */
	onReact?: (state: AvatarState) => void;
	/** A routine's conversation: what is sent here is written in it. */
	routineId?: string;
	/** The transcript's first row (a routine's conversation opens on the routine). */
	intro?: ReactNode;
	/** The message box's hint, instead of "Message <name>". */
	placeholder?: string;
	/** Actions beside the chat's own (opening a run's routine conversation from the chat). */
	extraActions?: Partial<ChatActions>;
}) {
	const store = useStore();
	const { notice, offline, notify, dismiss } = useChatNotice();
	// What the owner says into the message box, heard with their own key.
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
	/** This chat's bot: notices about its work show its face. */
	const self = botId ? bots.get(botId) : undefined;
	const mentions = useMentions(botId);
	const { data: skillList } = useResource(`skills:${botId ?? "all"}`, (api) => api.listSkills({ botId }));
	const skills = useMemo<Suggestion[]>(
		() => [
			// A bot's own chat also offers the built-in commands, first.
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
	// After Something else on a new bot's first question, the next message is the answer it sets itself up for.
	const [setupNext, setSetupNext] = useDerivedState(false, [botId]);
	const entry = useViewParam("entry");
	// Pins are a bot chat's own; a group chat has none.
	const pinIds = new Set(usePins(botId && "botId" in target ? botId : undefined).map((pin) => pin.entryId));
	const pin = usePinAction(botId && "botId" in target ? botId : undefined);
	// A page open over the chat (from a page card); the composer stays, so changes can be asked for while it shows.
	const openPage = useViewParam("page");
	// When the page was opened: the reply line under it shows only what came after.
	const pageOpenedAt = usePromise(async () => Date.now(), [openPage]).data ?? 0;
	const transcript = useRef<HTMLDivElement>(null);
	const [historyOpen, setHistoryOpen] = useDerivedState(false, [botId]);
	// On a voice call with this chat's bot: the call bar stands in for the message box.
	const [calling, setCalling] = useState(false);
	// A bot set to live calls rings live, unless the owner chose to take turns for this call (no OpenAI key).
	const liveCalls = useVoicePrefs(botId).call === "live";
	const [turnsThisCall, setTurnsThisCall] = useState(false);
	if (!calling && turnsThisCall) setTurnsThisCall(false);
	const [atBottom, setAtBottom] = useState(true);
	const jumpToLatest = () =>
		transcript.current?.scrollTo({
			top: transcript.current.scrollHeight,
			behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
		});
	const refreshBots = () => store.reload(BOTS);
	// A paused bot's chat says so above the message box, where Resume is.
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
			// A purchase goes ahead only with the person's passkey over this exact action.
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
		reply: (entry) =>
			setContext((was) => ({ replyTo: { id: entry.id, text: previewLine(entry.text, 300) }, nonce: next(was) })),
		quote: (text) => setContext((was) => ({ quote: text.slice(0, 500), nonce: next(was) })),
		draft: (text) => setContext((was) => ({ text, nonce: next(was) })),
		...("botId" in target && !routineId
			? {
					setup: (text?: string) => {
						if (text === undefined) {
							// The message box takes focus for the answer.
							setSetupNext(true);
							return setContext((was) => ({ nonce: next(was) }));
						}
						// A built-in command goes to the bot as the words it stands for.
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
		// A built-in command goes to the bot as the words it stands for.
		if (botId && "botId" in target) text = commandWords(text) ?? text;
		const id = store.socket.submit(target, text, {
			attachments: attachments.length ? attachments : undefined,
			replyTo: draft.replyTo?.id,
			quote: draft.quote,
			...(routineId ? { routineId } : {}),
			...(setupNext && text ? { setup: true } : {}),
		});
		if (text) setSetupNext(false);
		// The server writes the message only after recalling memory (seconds); it shows here until then.
		if (text)
			setPending((p) => ({
				after: p ? p.after : sent.at(-1)?.id,
				rows: [...(p?.rows ?? []), { id, text, at: Date.now() }],
			}));
	};

	const streamReplies = usePref("streamReplies");
	// The bot's model beside Send, in a chat with one bot, when the owner turned it on in Settings.
	const modelInComposer = usePref("modelInComposer");
	const chatBot = botId ? bots.get(botId) : undefined;
	// Calls are with one bot, in its own chat (not a routine's conversation, nor while a page is open).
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
	// Sent messages the server has not written yet: the nth new user message in the view confirms the nth one sent.
	const [pending, setPending] = useState<PendingSends>();
	const unconfirmed = pending ? unconfirmedSends(sent, pending) : [];
	if (pending && unconfirmed.length === 0) setPending(undefined);
	// A refused message never arrives.
	useSocketErrors(() => setPending(undefined));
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
			{/* Under a cover: kept as it was (scroll, draft), out of reach until the cover closes. */}
			<div inert={cover !== undefined} style={{ display: "contents" }}>
				{openPage ? (
					<PageStage pageId={openPage} onClose={() => setViewParam("page", null)} />
				) : (
					// A card's chosen option goes as the owner's reply, as if typed.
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

/** A paused bot takes no work: the line says so above the message box, with Resume. */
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

/** The view with the reply still being written left out: it shows once it is whole. */
function withoutStreaming(view: ConversationView): ConversationView {
	return { ...view, entries: view.entries.filter((entry) => !(entry.kind === "message" && entry.streaming)) };
}

/** While a page is open: what the bot is doing, then its latest reply, in one line above the composer. */
function PageActivity({ view, since, bot }: { view: ConversationView | undefined; since: number; bot?: Bot }) {
	const latest = view?.entries.findLast(
		(entry) => entry.kind === "message" && entry.role === "assistant" && (entry.streaming || entry.createdAt >= since),
	);
	// One plain line, as the sidebar shows it: no Markdown marks.
	const text = latest?.kind === "message" ? previewLine(latest.text, 500) : "";
	if (!view?.running && !text) return null;
	return (
		// Pressing it closes the page, back to the chat where the whole reply is.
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

/** A context's next nonce: each one handed to the message box is new, so it is taken in even when it repeats. */
const next = (was: { nonce: number } | undefined) => (was?.nonce ?? 0) + 1;

/** What the reference says before there is anything to name; one is drawn per run. */
const THINKING = ["Thinking it through", "Mulling it over", "Putting it together"];
const pickThinking = () => THINKING[Math.floor(Math.random() * THINKING.length)]!;

/**
 * `text`, but each value stays at least `hold` ms so quick tool calls don't flicker; the newest one waits its turn.
 * While not `live` (nothing on screen) it follows at once, so a new run never opens on the last run's words.
 */
function useHeldText(text: string, live: boolean, hold = 1200): string {
	const [shown, setShown] = useState(text);
	// When the shown value last changed: the next one waits until it has stood `hold` ms.
	const [since, setSince] = useState(() => performance.now());
	if (!live && shown !== text) setShown(text);
	usePromise(
		(signal) =>
			delay(Math.max(0, since + hold - performance.now()), signal).then(() => {
				setSince(performance.now());
				setShown(text);
			}),
		text === shown ? null : [text, shown, hold, since],
	);
	return shown;
}

/** How long a run may go without a word, a step or a status from the model before the chat says so. */
export const SLOW_START_MS = 20_000;

/**
 * Whether the run going now has had nothing from the model for SLOW_START_MS: no reply, no step, no status. Whatever
 * arrives ends it; a new run starts the count again.
 */
function useSlowStart(view: ConversationView | undefined): boolean {
	const running = view?.running ?? false;
	// The run going now, and how many entries the chat held as it began.
	const [run, setRun] = useState<{ seen: number }>();
	let current = run;
	if (!running && run) {
		current = undefined;
		setRun(undefined);
	} else if (running && !run) {
		current = { seen: view?.entries.length ?? 0 };
		setRun(current);
	}
	// Anything after the run began that is not the owner's own message is the model at work.
	const answered =
		Boolean(view?.activity) ||
		(view?.entries ?? [])
			.slice(current?.seen ?? 0)
			.some((entry) => !(entry.kind === "message" && entry.role === "user"));
	// The count starts with the run.
	const waited = usePromise(
		(signal) => delay(SLOW_START_MS, signal).then(() => true),
		running && !answered && current ? [current] : null,
	);
	return running && !answered && !waited.loading && waited.data === true;
}

/** While the bot works and its reply has not started streaming (tools, the computer): its avatar and what it is doing. */
function Working({ view, bot, onStop }: { view: ConversationView | undefined; bot?: Bot; onStop?: () => void }) {
	const last = view?.entries.at(-1);
	const running = view?.running ?? false;
	const slow = useSlowStart(view);
	const models = useModels();
	const model = bot?.model
		? (models.find((option) => option.provider === bot.model!.provider && option.modelId === bot.model!.modelId)
				?.name ?? bot.model.modelId)
		: "The model";
	// One phrase per run, drawn while idle so the next run opens on it.
	const drawn = usePromise(async () => pickThinking(), running ? null : [running]).data;
	const [first] = useState(pickThinking);
	const thinking = drawn ?? first;
	// The status the bot set, else what its tool is doing, else thinking (the reference's phrases). Between tool
	// calls the last named activity stays, so the line doesn't flip back to thinking after every call.
	const [named, setNamed] = useState<string>();
	const naming = running ? (view?.activity ?? named) : undefined;
	if (naming !== named) setNamed(naming);
	const label = useHeldText(naming ?? thinking, running);
	if (!view?.running || (last?.kind === "message" && last.streaming && getPrefs().streamReplies)) return null;
	// A routine's run already says this on its row, with its dots; a later step ("Reading the diff") still shows here.
	if (last?.kind === "routine-run" && last.status === "running" && last.label === label) return null;
	// The face at work beside the words, not the thinking dots: the words already say it is thinking.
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

/** Everything "@" can name: the user's other bots, group chats, routines and connected apps. */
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

/** Messages sent from this screen that the view has not shown yet; `after` is the last user message when they were sent. */
export type PendingSends = { after?: string; rows: { id: string; text: string; at: number }[] };

/**
 * The sends the view has not confirmed. New user messages are the ones after `after` (a long chat's view is a window,
 * so counting all user messages would stall when old ones leave it); the nth new one confirms the nth send. If `after`
 * has left the window, every message in it is new.
 */
export function unconfirmedSends(sent: readonly { id: string }[], pending: PendingSends): PendingSends["rows"] {
	const at = pending.after === undefined ? -1 : sent.findIndex((message) => message.id === pending.after);
	const arrived = pending.after !== undefined && at < 0 ? sent.length : sent.length - (at + 1);
	return pending.rows.slice(arrived);
}
