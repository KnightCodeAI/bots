// A bot's routines at the top of its details: each opens its conversation over the chat (Edit is there); New routine
// adds one, also when there are none.
import { type Bot, isReminder, type Routine } from "@knightcode/bots-protocol";
import { CalendarClock, Plus } from "../icons/index.ts";
import type { CSSProperties } from "react";
import { navigate } from "../shell/routes.ts";
import { useResource } from "../state/store.ts";
import { routineColor } from "./RoutineCalendar.tsx";
import { openRoutineConversation } from "./RoutineConversation.tsx";
import { PHONE_QUERY } from "../shell/MobileNav.tsx";

/** A routine's state in the list: on (with its last day), ended, done or paused. */
export function routineState(routine: Routine): string {
	if (routine.ended && !routine.active) return "Ended";
	if (routine.active)
		return routine.endsAt
			? `On, until ${new Date(routine.endsAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
			: "On";
	return isReminder(routine.triggers) && routine.lastRunAt ? "Done" : "Paused";
}

const routinePath = (botId: string, id = "new") =>
	`/bots/${encodeURIComponent(botId)}/routines/${encodeURIComponent(id)}`;

/** The list, or the empty note. */
export function RoutineList({ bot }: { bot: Bot }) {
	const { data } = useResource(`routines:${bot.id}`, (api) => api.listRoutines({ botId: bot.id }));
	const routines = data?.routines ?? [];
	const { data: all } = useResource("routines:all", (api) => api.listRoutines({}));
	const order = (all?.routines ?? []).map((routine) => routine.id);
	const head = (
		<div className="kb-group__title kb-group__title--action">
			<span>Routines</span>
			<span className="kb-group__actions">
				<button type="button" className="kb-browser__more" onClick={() => navigate({ name: "routines" })}>
					<CalendarClock size={12} /> Calendar
				</button>
				<button type="button" className="kb-browser__more" onClick={() => navigate(routinePath(bot.id))}>
					<Plus size={12} /> New routine
				</button>
			</span>
		</div>
	);
	// Empty, New routine is still here: otherwise the editor opens only from chat or the search palette.
	if (data === undefined) return <section className="kb-group">{head}</section>;
	if (routines.length === 0)
		return (
			<section className="kb-group">
				{head}
				<p className="kb-pane__empty">
					Routines are recurring tasks this bot runs on a schedule. Add one here, or ask it in chat.
				</p>
			</section>
		);
	return (
		<section className="kb-group">
			{head}
			<ul className="kb-group__list">
				{routines.map((routine) => (
					<li key={routine.id}>
						<button
							type="button"
							className="kb-group__row kb-group__row--button"
							aria-label={`Open the ${routine.name} conversation`}
							onClick={() =>
								// On a phone the pane covers the chat: it closes, so the conversation shows.
								matchMedia(PHONE_QUERY).matches
									? navigate(`/bots/${encodeURIComponent(bot.id)}?routine=${encodeURIComponent(routine.id)}`)
									: openRoutineConversation(routine.id)
							}
						>
							<span className="kb-routine-row__name">
								<span
									className="kb-routine-row__dot"
									aria-hidden="true"
									style={{ "--kb-routine": `var(--kb-routine-${routineColor(routine, order)})` } as CSSProperties}
								/>
								{routine.name}
							</span>
							<span className="kb-group__value">{routineState(routine)}</span>
						</button>
					</li>
				))}
			</ul>
		</section>
	);
}
