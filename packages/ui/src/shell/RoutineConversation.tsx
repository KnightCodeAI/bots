// A routine's conversation, inside its bot's chat (never in the sidebar): a sheet over the chat, as a bot exchange
// opens, with the routine's runs and what was said about them, and a message box that writes in it. The header keeps
// the bot's pill and grows "› Routine" out of it; the transcript opens on the routine (when it runs, its next run, Run
// now, Edit, Pause). Its runs still show in the chat as one line each, and a line links back here.
import type { Bot, ConversationView, Entry, Routine } from "@bots/protocol";
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { BotAvatar } from "../primitives/avatar/BotAvatar.tsx";
import { Thread } from "../features/chat/Thread.tsx";
import { ChevronRight, Pause, Pencil, Play } from "../primitives/icons/index.ts";
import { RoutineMark } from "../shared/routines/RoutineRun.tsx";
import { Button } from "../primitives/Button.tsx";
import { useToast } from "../primitives/Toast.tsx";
import { navigate, setViewParam } from "../framework/routes.ts";
import { useResource, useStore } from "../client/store.ts";
import { busyInRoutine, routineEntries } from "../features/routines/conversation.ts";
import { routineColor } from "../shared/routines/routine-color.ts";
import { routineState } from "../features/routines/RoutineList.tsx";
import { triggerWords } from "../framework/schedule-words.ts";

/** The routine a conversation is open on, with its colour. */
function useConversationRoutine(botId: string, routineId: string) {
	const { data } = useResource(`routines:${botId}`, (api) => api.listRoutines({ botId }));
	const { data: all } = useResource("routines:all", (api) => api.listRoutines({}));
	const routine = data?.routines.find((candidate) => candidate.id === routineId);
	const color = routineColor(
		routine,
		(all?.routines ?? []).map((candidate) => candidate.id),
	);
	return { routine, color, loaded: data !== undefined };
}

const paint = (color: string) => ({ "--kb-routine": `var(--kb-routine-${color})` }) as CSSProperties;

/** Closes the conversation, back to the chat. */
export const closeRoutineConversation = () => setViewParam("routine", null);

/** Opens a routine's conversation over its bot's chat. */
export const openRoutineConversation = (routineId: string) => setViewParam("routine", routineId);

/** The header while a routine's conversation is open: the bot's pill (back to the chat), then "› Routine". */
export function RoutineHeader({ bot, routineId }: { bot: Bot; routineId: string }) {
	const { routine, color } = useConversationRoutine(bot.id, routineId);
	return (
		<div role="group" data-ref="chat-header" style={{ display: "flex", justifyContent: "center", minWidth: 0 }}>
			<div
				role="heading"
				aria-level={1}
				aria-label={routine ? `${routine.name}, a routine of ${bot.name}` : bot.name}
				className="kb-identity kb-exchange-head kb-routine-head"
				data-ref="routine-header"
				style={paint(color)}
			>
				<button
					type="button"
					className="kb-routine-head__back"
					aria-label={`Back to the chat with ${bot.name}`}
					onClick={closeRoutineConversation}
				>
					<BotAvatar bot={bot} size={24} />
					<span className="kb-identity__name">{bot.name}</span>
				</button>
				{routine && (
					<span className="kb-exchange-head__tail">
						<span className="kb-exchange-head__tail-inner">
							<span className="kb-routine-head__sep" aria-hidden="true">
								<ChevronRight size={14} strokeWidth={2} />
							</span>
							<span className="kb-routine-head__routine">
								<RoutineMark routine={routine} size={16} />
								<span className="kb-identity__name" title={routine.name}>
									{routine.name}
								</span>
							</span>
						</span>
					</span>
				)}
			</div>
		</div>
	);
}

/** "Mon 9:00 AM" for a time this week, else "Mon, Dec 14, 9:00 AM". */
function nextRunWords(at: number, now = Date.now()): string {
	const soon = at - now < 6 * 86_400_000;
	return new Date(at).toLocaleString(undefined, {
		weekday: "short",
		...(soon ? {} : { month: "short", day: "numeric" }),
		hour: "numeric",
		minute: "2-digit",
	});
}

/** The conversation's first row: the routine, when it runs and what is next, and what the owner can do with it. */
function RoutineIntro({
	bot,
	routine,
	empty,
	onChanged,
}: {
	bot: Bot;
	routine: Routine;
	/** Whether it has no runs; undefined while that is still being read. */
	empty: boolean | undefined;
	onChanged: () => void;
}) {
	const store = useStore();
	const toast = useToast();
	const [busy, setBusy] = useState<"run" | "pause" | undefined>();
	const when = routine.triggers.length
		? routine.triggers.map((trigger) => triggerWords(trigger)).join(" · ")
		: "No trigger yet";
	const next = routine.active && routine.nextRunAt ? `Next ${nextRunWords(routine.nextRunAt)}` : undefined;
	const runNow = async () => {
		setBusy("run");
		try {
			await store.api.testRoutine({ id: routine.id });
			toast({ text: `Running "${routine.name}" now`, detail: "Its run shows here.", tone: "success", bot });
		} catch (error) {
			toast({ text: "It did not run", detail: (error as Error).message, tone: "error", bot });
		} finally {
			setBusy(undefined);
		}
	};
	const togglePause = async () => {
		setBusy("pause");
		try {
			await store.api.updateRoutine({ id: routine.id, active: !routine.active });
			onChanged();
		} catch (error) {
			toast({ text: "It did not change", detail: (error as Error).message, tone: "error", bot });
		} finally {
			setBusy(undefined);
		}
	};
	return (
		<header className="kb-entry kb-routine-intro" data-ref="routine-intro">
			<span className="kb-routine-intro__badge" aria-hidden="true">
				<RoutineMark routine={routine} size={24} />
			</span>
			<h2 className="kb-routine-intro__name">{routine.name}</h2>
			<p className="kb-routine-intro__when">
				{when}
				{next ? ` · ${next}` : ""}
			</p>
			<p className="kb-routine-intro__state" data-state={routine.active ? "on" : "off"}>
				{routineState(routine)}
			</p>
			<div className="kb-routine-intro__actions">
				<Button size="sm" variant="secondary" disabled={busy !== undefined} onClick={() => void runNow()}>
					<Play size={14} /> Run now
				</Button>
				<Button
					size="sm"
					variant="secondary"
					// The editor opens over this conversation, which stays open underneath; closing it comes back here.
					onClick={() =>
						navigate(
							`/bots/${encodeURIComponent(bot.id)}/routines/${encodeURIComponent(routine.id)}?routine=${encodeURIComponent(routine.id)}`,
						)
					}
				>
					<Pencil size={14} /> Edit
				</Button>
				<Button size="sm" variant="secondary" disabled={busy !== undefined} onClick={() => void togglePause()}>
					{routine.active ? (
						<>
							<Pause size={14} /> Pause
						</>
					) : (
						<>
							<Play size={14} /> Resume
						</>
					)}
				</Button>
			</div>
			<p className="kb-routine-intro__hint">
				{empty
					? `No runs yet. Each run and anything you say about it collects here; your chat with ${bot.name} shows a line for each run.`
					: `Each run and anything you say about it collects here. ${bot.name} knows which routine you mean.`}
			</p>
			{empty === undefined && (
				<span className="kb-typing kb-routine-intro__loading" role="status" aria-label="Loading its runs">
					<span />
					<span />
					<span />
				</span>
			)}
		</header>
	);
}

/** The sheet over the chat: the routine's conversation, live, with the runs read back from history too. */
export function RoutineSheet({
	bot,
	routineId,
	view,
}: {
	bot: Bot;
	routineId: string;
	/** The bot's chat as it is now (live). */
	view: ConversationView | undefined;
}) {
	const store = useStore();
	const { routine, color, loaded } = useConversationRoutine(bot.id, routineId);
	// The runs older than the live window, read once when it opens (undefined until they arrive).
	const [earlier, setEarlier] = useState<Entry[]>();
	useEffect(() => {
		let gone = false;
		setEarlier(undefined);
		store.api
			.getHistory({ botId: bot.id, routineId, limit: 200 })
			.then((page) => !gone && setEarlier(page.entries))
			.catch(() => !gone && setEarlier([]));
		return () => {
			gone = true;
		};
	}, [store, bot.id, routineId]);
	const [closing, setClosing] = useState(false);
	// Moved here from another routine's conversation: the new content fades in (the first opening rises with the sheet).
	const first = useRef(routineId);
	const switched = routineId !== first.current;
	const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
	const close = () => (reducedMotion ? closeRoutineConversation() : setClosing(true));
	useEffect(() => {
		// Escape closes it, unless it is closing a menu or clearing what is being typed.
		const onKey = (event: KeyboardEvent) => {
			if (event.key !== "Escape" || event.defaultPrevented) return;
			// A dialog over it (the routine's editor) takes its own Escape.
			if (document.querySelector("dialog[open], [role='dialog'], [role='alertdialog']")) return;
			const typing = event.target instanceof HTMLTextAreaElement && event.target.value !== "";
			if (!typing) close();
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	});
	// A routine deleted (or of another bot) has no conversation here: back to the chat.
	useEffect(() => {
		if (loaded && !routine) closeRoutineConversation();
	}, [loaded, routine]);
	const ref = routine ?? { id: routineId, name: "" };
	const shown = useMemo<ConversationView | undefined>(
		() =>
			view && {
				...view,
				entries: routineEntries(view.entries, earlier ?? [], ref),
				running: busyInRoutine(view, ref),
				hasEarlier: false,
			},
		[view, earlier, ref.id, ref.name],
	);
	const reload = () => {
		store.reload(`routines:${bot.id}`);
		store.reload("routines:all");
	};
	return (
		<section
			className="kb-exchange-sheet kb-routine-sheet"
			aria-label={routine ? `${routine.name} conversation` : "Routine conversation"}
			data-closing={closing ? "" : undefined}
			data-switched={switched ? "" : undefined}
			data-ref="routine-sheet"
			style={paint(color)}
			onAnimationEnd={(event) => closing && event.target === event.currentTarget && closeRoutineConversation()}
		>
			{routine && (
				// Keyed by routine: its own draft and scroll; the new routine's content fades in over the sheet's own
				// background, so moving between routines never shows the chat underneath.
				<div key={routine.id} className="kb-routine-sheet__content">
					<Thread
						target={{ botId: bot.id }}
						view={shown}
						name={bot.name}
						botId={bot.id}
						routineId={routine.id}
						placeholder={`Message ${bot.name} about ${routine.name}`}
						intro={
							<RoutineIntro
								bot={bot}
								routine={routine}
								empty={
									// "No runs yet" only once its history has arrived: a slow first load is not an empty routine.
									earlier === undefined || !shown ? undefined : shown.entries.length === 0
								}
								onChanged={reload}
							/>
						}
					/>
				</div>
			)}
		</section>
	);
}
