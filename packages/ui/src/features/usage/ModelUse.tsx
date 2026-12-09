// Model use on the Usage & billing page: one list, all bots first, then each bot by what it cost in the last 30 days.
// A row says what the bot used and its caps in a few words; the cap closest to its end shows as a bar. Caps are
// edited one row at a time, in a small panel that opens under the row, instead of four fields on every row.
import type { Bot, CapLimits, CapState, UsageCaps as Caps, UsageRow } from "@bots/protocol";
import { useId, useRef, useState } from "react";
import { BotAvatarView } from "../../primitives/avatar/BotAvatarView.tsx";
import { Users } from "../../primitives/icons/index.ts";
import { Button } from "../../primitives/Button.tsx";
import { Input } from "../../primitives/Input.tsx";
import { Select } from "../../primitives/Select.tsx";
import { SettingsSection } from "../../primitives/settings-parts.tsx";
import { BOTS, type BotList, useResource, useStore } from "../../client/store.ts";
import { around, capPeriod, paceOf } from "./pace.ts";
import { PaceMark } from "./PaceMark.tsx";
import { limitsOf } from "../../shared/UsageCaps.tsx";
import { useLayoutMeasure } from "../../framework/hooks.ts";

type Field = keyof CapLimits;
type Draft = Record<Field, string>;

const FIELDS: { field: Field; unit: "usd" | "tokens"; period: "day" | "month" }[] = [
	{ field: "dailyUsd", unit: "usd", period: "day" },
	{ field: "monthlyUsd", unit: "usd", period: "month" },
	{ field: "dailyTokens", unit: "tokens", period: "day" },
	{ field: "monthlyTokens", unit: "tokens", period: "month" },
];

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const wholeMoney = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const plural = new Intl.PluralRules("en-US");

const runs = (n: number) => `${compact.format(n)} ${plural.select(n) === "one" ? "run" : "runs"}`;
const capAmount = (unit: "usd" | "tokens", value: number) =>
	unit === "usd" ? (Number.isInteger(value) ? wholeMoney : money).format(value) : `${compact.format(value)} tokens`;

/** "$5 a day", "2M tokens a month": one cap in words. */
const capWords = (unit: "usd" | "tokens", period: "day" | "month", value: number) =>
	`${capAmount(unit, value)} a ${period}`;

/** Every cap that is set, in words, dollars first. */
function capsInWords(limits: CapLimits | undefined): string[] {
	return FIELDS.flatMap(({ field, unit, period }) => {
		const value = limits?.[field];
		return value ? [capWords(unit, period, value)] : [];
	});
}

const draftOf = (limits: CapLimits | undefined): Draft =>
	Object.fromEntries(FIELDS.map(({ field }) => [field, limits?.[field] ? String(limits[field]) : ""])) as Draft;

interface Totals {
	runs: number;
	tokens: number;
	cost: number;
}

/** Who a row is about: the account's bots together, a bot that can take caps, or one gone from the list. */
type Who = { kind: "account" } | { kind: "bot"; bot: Bot } | { kind: "gone"; id: string; name: string; bot?: Bot };

/** "Reviewer's", "All bots'". */
const possessive = (name: string) => (name.endsWith("s") ? `${name}'` : `${name}'s`);

const keyOf = (who: Who) => (who.kind === "account" ? "account" : who.kind === "bot" ? who.bot.id : `gone:${who.id}`);
const nameOf = (who: Who) => (who.kind === "account" ? "All bots" : who.kind === "bot" ? who.bot.name : who.name);

/** The section. `rows` are the last 30 days of usage; `archived` names bots that left the list but still used models. */
export function ModelUse({
	bots,
	archived,
	rows,
}: {
	bots: readonly Bot[];
	archived: readonly Bot[];
	rows: UsageRow[];
}) {
	const store = useStore();
	const { data: account } = useResource("account", (api) => api.getAccount({}));
	const { data: states } = useResource("usage-caps", (api) => api.usageCaps({}));
	const [editing, setEditing] = useState<string>();
	if (!account) return null;
	const caps: Caps = account.usageCaps ?? {};

	const totals = new Map<string, Totals>();
	const all: Totals = { runs: 0, tokens: 0, cost: 0 };
	for (const row of rows) {
		const total = totals.get(row.botId) ?? { runs: 0, tokens: 0, cost: 0 };
		const tokens = row.inputTokens + row.outputTokens;
		total.runs += row.runs;
		total.tokens += tokens;
		total.cost += row.costUsd;
		all.runs += row.runs;
		all.tokens += tokens;
		all.cost += row.costUsd;
		totals.set(row.botId, total);
	}
	// Live bots by what they cost, the unused ones after in sidebar order; then bots that left the list but used models.
	const live = [...bots].sort((a, b) => (totals.get(b.id)?.cost ?? -1) - (totals.get(a.id)?.cost ?? -1));
	const gone: Who[] = [...totals.keys()]
		.filter((id) => !bots.some((bot) => bot.id === id))
		.map((id) => {
			const bot = archived.find((b) => b.id === id);
			return { kind: "gone", id, name: bot ? `${bot.name} (archived)` : "A deleted bot", bot };
		});
	const who: Who[] = [{ kind: "account" }, ...live.map((bot): Who => ({ kind: "bot", bot })), ...gone];

	const saveAccount = async (next: CapLimits) => {
		await store.api.updateAccount({ usageCaps: { ...caps, account: next } });
		await Promise.all([store.reload("account"), store.reload("usage-caps")]);
	};
	const saveBot = async (bot: Bot, next: CapLimits) => {
		const saved = await store.api.updateBot({ botId: bot.id, caps: next });
		store.set<BotList>(
			BOTS,
			(list) => list && { ...list, bots: list.bots.map((b) => (b.id === saved.id ? saved : b)) },
		);
		await store.reload("usage-caps");
	};
	const statesOf = (w: Who) =>
		(states?.caps ?? []).filter((cap) =>
			w.kind === "account"
				? cap.scope === "account"
				: cap.scope === "bot" && cap.botId === (w.kind === "bot" ? w.bot.id : w.id),
		);

	return (
		<SettingsSection
			title="Model use"
			hint="The last 30 days, at your providers' listed prices; you pay them directly. Caps stop model use at a daily or monthly amount."
		>
			<div className="kb-set-card kb-use" data-ref="usage-caps">
				{who.map((w) => {
					const key = keyOf(w);
					const limits = w.kind === "account" ? caps.account : w.kind === "bot" ? w.bot.caps : undefined;
					return (
						<UseRow
							key={key}
							who={w}
							totals={w.kind === "account" ? all : totals.get(w.kind === "bot" ? w.bot.id : w.id)}
							limits={limits}
							states={statesOf(w)}
							open={editing === key}
							onOpen={() => setEditing(key)}
							onClose={() => setEditing(undefined)}
							onSave={
								w.kind === "account" ? saveAccount : w.kind === "bot" ? (next) => saveBot(w.bot, next) : undefined
							}
						/>
					);
				})}
			</div>
			<div className="kb-set-card">
				<div className="kb-set-row">
					<div className="kb-set-row__copy">
						<span className="kb-set-row__title">When a cap is reached</span>
						<span className="kb-set-row__hint">Work already running finishes either way.</span>
					</div>
					<div className="kb-set-row__control">
						<Select
							label="When a cap is reached"
							dataRef="caps-stops"
							value={caps.stops ?? "unattended"}
							onValueChange={(stops) =>
								void store.api
									.updateAccount({ usageCaps: { ...caps, stops: stops as Caps["stops"] } })
									.then(() => store.reload("account"))
							}
							options={[
								{ value: "unattended", label: "Stop work nobody waits on" },
								{ value: "everything", label: "Stop everything" },
							]}
						/>
					</div>
				</div>
			</div>
			<p className="kb-set-section__hint kb-use__note">
				Work nobody waits on is routines, messages from other bots, automatic preparation and other people in your chat
				apps. Days and months run in UTC, and models with no listed price count only in tokens.
			</p>
		</SettingsSection>
	);
}

/** One row: who, what they used, their caps in words and the cap nearest its end as a bar; the editor opens under it. */
function UseRow({
	who,
	totals,
	limits,
	states,
	open,
	onOpen,
	onClose,
	onSave,
}: {
	who: Who;
	totals: Totals | undefined;
	limits: CapLimits | undefined;
	states: CapState[];
	open: boolean;
	onOpen: () => void;
	onClose: () => void;
	onSave?: (next: CapLimits) => Promise<unknown>;
}) {
	const name = nameOf(who);
	const words = capsInWords(limits);
	const editorId = useId();
	const trigger = useRef<HTMLButtonElement>(null);
	const wasOpen = useRef(open);
	// Closing hands focus back to the button that opened the editor.
	useLayoutMeasure(
		trigger,
		(button) => {
			if (wasOpen.current && !open) button.focus();
			wasOpen.current = open;
		},
		[open],
	);
	const nearest = [...states].sort((a, b) => b.percent - a.percent)[0];
	const used = totals && totals.runs > 0;
	const avatar = who.kind === "account" ? undefined : who.kind === "bot" ? who.bot : who.bot;
	return (
		<div
			className="kb-use__row"
			data-open={open ? "" : undefined}
			data-ref={who.kind === "bot" ? "bot-caps" : undefined}
		>
			<div className="kb-use__head">
				<span className="kb-use__mark" aria-hidden>
					{avatar ? (
						<BotAvatarView
							shape={avatar.avatar.shape}
							color={avatar.avatar.color}
							size={24}
							isInteractive={false}
							isFollowingPointer={false}
						/>
					) : (
						<Users size={14} />
					)}
				</span>
				<div className="kb-use__copy">
					<span className="kb-use__name">{name}</span>
					<span className="kb-use__stats">
						{used ? (
							<>
								<span className="kb-use__cost">{money.format(totals.cost)}</span>
								<span aria-hidden> · </span>
								{compact.format(totals.tokens)} tokens
								<span aria-hidden> · </span>
								{runs(totals.runs)}
							</>
						) : (
							"No model use in the last 30 days"
						)}
					</span>
				</div>
				{onSave && (
					<button
						ref={trigger}
						type="button"
						className="kb-use__caps"
						data-set={words.length ? "" : undefined}
						aria-expanded={open}
						aria-controls={open ? editorId : undefined}
						aria-label={words.length ? `${possessive(name)} caps: ${words.join(", ")}. Edit` : `Add a cap for ${name}`}
						onClick={open ? onClose : onOpen}
					>
						{words.length === 0
							? "Add cap"
							: words.length > 2
								? `${words.slice(0, 2).join(" · ")} +${words.length - 2}`
								: words.join(" · ")}
					</button>
				)}
			</div>
			{nearest && <CapMeter cap={nearest} />}
			{open && onSave && (
				<CapEditor id={editorId} name={name} limits={limits} states={states} onSave={onSave} onClose={onClose} />
			)}
		</div>
	);
}

const resetsAt = (cap: CapState) =>
	new Date(cap.resetsAt).toLocaleString(undefined, {
		weekday: cap.period === "day" ? "short" : undefined,
		month: cap.period === "month" ? "short" : undefined,
		day: cap.period === "month" ? "numeric" : undefined,
		hour: "numeric",
		minute: "2-digit",
	});

/** A cap's use: a bar that is quiet below 80%, amber from there and red once reached, and a line saying where it is. */
function CapMeter({ cap }: { cap: CapState }) {
	const tone = cap.reached ? "reached" : cap.warn ? "close" : undefined;
	const width = Math.min(100, cap.percent);
	const when = cap.period === "day" ? "today" : "this month";
	const [now] = useState(Date.now);
	const pace = paceOf({ ...capPeriod(cap.period, cap.resetsAt), now, used: cap.used, total: cap.limit });
	return (
		<div className="kb-use__meter" data-tone={tone} data-ref="usage-cap">
			<div
				className="kb-usage-meter__track"
				role="meter"
				aria-label={`${capAmount(cap.unit, cap.limit)} cap ${when}: ${cap.percent}% used`}
				aria-valuemin={0}
				aria-valuemax={100}
				aria-valuenow={width}
			>
				<span className="kb-usage-meter__fill kb-caps__fill" style={{ width: `${width}%` }} />
				{!cap.reached && <PaceMark percent={pace.percent} period={cap.period} />}
			</div>
			<span className="kb-use__meter-line">
				{cap.reached ? "Cap reached: " : ""}
				{capAmount(cap.unit, cap.used)} of {capAmount(cap.unit, cap.limit)} {when}
				{!cap.reached && pace.runsOutAt ? `, reaching it ${around(pace.runsOutAt, cap.period)} at this pace` : ""}
				{". "}Resets {resetsAt(cap)}.
			</span>
		</div>
	);
}

/**
 * The caps for one row: dollars and tokens, each per day and per month, with the columns named once. Empty is no cap.
 * Save checks every field first and says which one is wrong; Escape or Cancel closes without saving.
 */
function CapEditor({
	id,
	name,
	limits,
	states,
	onSave,
	onClose,
}: {
	id: string;
	name: string;
	limits: CapLimits | undefined;
	states: CapState[];
	onSave: (next: CapLimits) => Promise<unknown>;
	onClose: () => void;
}) {
	const [draft, setDraft] = useState(() => draftOf(limits));
	const [problem, setProblem] = useState<string>();
	const [invalid, setInvalid] = useState<Field[]>([]);
	const [saving, setSaving] = useState(false);
	const first = useRef<HTMLInputElement>(null);
	const inputs = useRef<Partial<Record<Field, HTMLInputElement | null>>>({});
	const problemId = useId();
	useLayoutMeasure(first, (field) => field.focus(), []);
	const hasCaps = capsInWords(limits).length > 0;
	const commit = async (next: CapLimits) => {
		setSaving(true);
		try {
			await onSave(next);
			onClose();
		} catch {
			setProblem("Your caps did not save. Check your connection and try again.");
		} finally {
			setSaving(false);
		}
	};
	const save = () => {
		const wrong = FIELDS.filter(({ field, unit }) => {
			const raw = draft[field].trim().replace(/[$,\s]/g, "");
			if (raw === "") return false;
			const value = Number(raw);
			return !Number.isFinite(value) || value < 0 || (unit === "tokens" && !Number.isInteger(value));
		});
		const next = wrong.length ? undefined : limitsOf(draft);
		if (!next) {
			const [bad] = wrong;
			setInvalid(wrong.map(({ field }) => field));
			if (bad) inputs.current[bad.field]?.focus();
			return setProblem(
				bad?.unit === "tokens"
					? `Tokens per ${bad.period} takes a whole number, like 500000.`
					: `Dollars per ${bad?.period ?? "day"} takes an amount, like 2.50.`,
			);
		}
		setProblem(undefined);
		setInvalid([]);
		void commit(next);
	};
	const field = (f: Field, unit: "usd" | "tokens", period: "day" | "month", isFirst = false) => {
		const state = states.find((cap) => cap.unit === unit && cap.period === period);
		return (
			<span className="kb-caps__input" data-unit={unit}>
				{unit === "usd" && <span className="kb-caps__prefix">$</span>}
				<Input
					ref={(element) => {
						inputs.current[f] = element;
						if (isFirst) first.current = element;
					}}
					aria-label={`${name}: ${unit === "usd" ? "dollars" : "tokens"} per ${period}`}
					aria-describedby={invalid.includes(f) ? problemId : undefined}
					aria-invalid={invalid.includes(f) || undefined}
					inputMode={unit === "usd" ? "decimal" : "numeric"}
					placeholder="None"
					value={draft[f]}
					title={state ? `${capAmount(unit, state.used)} used ${period === "day" ? "today" : "this month"}` : undefined}
					onChange={(event) => {
						setDraft((current) => ({ ...current, [f]: event.target.value }));
						setProblem(undefined);
						setInvalid([]);
					}}
					onKeyDown={(event) => {
						if (event.key === "Enter") save();
					}}
				/>
			</span>
		);
	};
	return (
		<div
			id={id}
			className="kb-cap-editor"
			role="group"
			aria-label={`${possessive(name)} caps`}
			data-own-escape=""
			onKeyDown={(event) => {
				if (event.key === "Escape") onClose();
			}}
		>
			<div className="kb-cap-editor__grid">
				<span />
				<span className="kb-cap-editor__col">Per day</span>
				<span className="kb-cap-editor__col">Per month</span>
				<span className="kb-cap-editor__unit">Dollars</span>
				{field("dailyUsd", "usd", "day", true)}
				{field("monthlyUsd", "usd", "month")}
				<span className="kb-cap-editor__unit">Tokens</span>
				{field("dailyTokens", "tokens", "day")}
				{field("monthlyTokens", "tokens", "month")}
			</div>
			{problem && (
				<span id={problemId} className="kb-caps__problem" role="alert">
					{problem}
				</span>
			)}
			<div className="kb-cap-editor__foot">
				<span className="kb-cap-editor__hint">Leave a field empty for no cap.</span>
				{hasCaps && (
					<Button variant="subtle" size="sm" disabled={saving} onClick={() => void commit({})}>
						Remove caps
					</Button>
				)}
				<Button variant="secondary" size="sm" disabled={saving} onClick={onClose}>
					Cancel
				</Button>
				<Button variant="primary" size="sm" disabled={saving} onClick={save}>
					{saving ? "Saving…" : "Save caps"}
				</Button>
			</div>
		</div>
	);
}
