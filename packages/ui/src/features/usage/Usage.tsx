// Usage: the plan, this month's computer hours against what the plan includes, the spending limit for credits, and what
// each bot used. Model costs are the providers' own; the user pays them directly.
import type { Billing } from "@bots/protocol";
import { useRef, useState } from "react";
import { BotAvatarView } from "../../primitives/avatar/BotAvatarView.tsx";
import { Button } from "../../primitives/Button.tsx";
import { Input } from "../../primitives/Input.tsx";
import { Select } from "../../primitives/Select.tsx";
import { SettingsSection } from "../../primitives/settings-parts.tsx";
import { navigate } from "../../framework/routes.ts";
import { useBots, useResource, useStore } from "../../client/store.ts";
import { ModelUse } from "./ModelUse.tsx";
import { UsageChart } from "./UsageChart.tsx";
import { around, paceOf, utcMonth } from "./pace.ts";
import { PaceMark } from "./PaceMark.tsx";
import { flushSync } from "react-dom";

const LIMITS = [
	{ value: "none", label: "None" },
	{ value: "10", label: "$10" },
	{ value: "25", label: "$25" },
	{ value: "50", label: "$50" },
	{ value: "100", label: "$100" },
];

const CUSTOM = "custom";

const DAY = 86_400_000;

/**
 * The monthly limit on computer credits: a common amount from the list, or any amount the user types after choosing
 * Custom (whole dollars or cents). Shown at once; saving waits on the computer, which can take seconds to answer.
 */
function SpendingLimit({ value }: { value: number | null }) {
	const store = useStore();
	const [typing, setTyping] = useState<string>();
	const [problem, setProblem] = useState<string>();
	const field = useRef<HTMLInputElement>(null);
	const current = value == null ? "none" : String(value);
	const options = [
		...(LIMITS.some((l) => l.value === current)
			? LIMITS
			: [...LIMITS, { value: current, label: `$${Number.isInteger(value) ? value : value?.toFixed(2)}` }]),
		{ value: CUSTOM, label: "Custom…" },
	];
	const save = (next: number | null) => {
		store.set<Billing>("billing", (billing) => billing && { ...billing, spendingLimit: next });
		void store.api
			.setSpendingLimit({ limit: next })
			.then((saved) => store.set("billing", () => saved))
			.catch(() => store.reload("billing"));
	};
	const saveTyped = () => {
		if (typing === undefined) return;
		const raw = typing.trim().replace(/[$,\s]/g, "");
		// Left empty: nothing was typed, so the limit stays as it was.
		if (!raw) {
			setTyping(undefined);
			return setProblem(undefined);
		}
		const amount = Number(raw);
		if (!Number.isFinite(amount) || amount <= 0)
			return setProblem("Type an amount above $0, such as 75 or 12.50, or choose None for no limit.");
		const cents = Math.round(amount * 100) / 100;
		setProblem(undefined);
		setTyping(undefined);
		if (cents !== value) save(cents);
	};
	return (
		<div className="kb-spend">
			<div className="kb-spend__controls">
				{typing !== undefined && (
					<span className="kb-caps__input" data-unit="usd">
						<span className="kb-caps__prefix">$</span>
						<Input
							aria-label="Custom spending limit, in dollars"
							data-ref="spending-limit-custom"
							inputMode="decimal"
							placeholder="Amount"
							ref={field}
							value={typing}
							onChange={(event) => {
								setTyping(event.target.value);
								setProblem(undefined);
							}}
							onBlur={saveTyped}
							onKeyDown={(event) => {
								if (event.key === "Enter") saveTyped();
								if (event.key === "Escape") {
									setTyping(undefined);
									setProblem(undefined);
								}
							}}
						/>
					</span>
				)}
				<Select
					label="Spending limit"
					value={typing !== undefined ? CUSTOM : current}
					// Choosing Custom shows the field: it takes focus instead of the list's button.
					onCloseAutoFocus={(event) => {
						if (!field.current) return;
						event.preventDefault();
						field.current.focus();
					}}
					options={options}
					onValueChange={(next) => {
						if (next === CUSTOM) return setTyping(value == null ? "" : String(value));
						setTyping(undefined);
						setProblem(undefined);
						save(next === "none" ? null : Number(next));
					}}
				/>
			</div>
			{problem && (
				<span className="kb-caps__problem" role="alert">
					{problem}
				</span>
			)}
		</div>
	);
}

/** Scrolls to the billing part of this page (top-ups, receipts). */
export function showBilling(): void {
	document.getElementById("kb-billing")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** The plan and what it covers, with the user's bots as its art. Also heads the Account page. */
export function PlanCard() {
	const { data: billing } = useResource("billing", (api) => api.getBilling({}));
	const { data: bots } = useBots();
	const plan = billing?.plan ?? "none";
	const subscribed = plan === "active" || plan === "trial";
	return (
		<section className="kb-plan-card">
			<div className="kb-plan-card__copy">
				<div className="kb-plan-card__text">
					<p className="kb-plan-card__title">
						{subscribed ? "Your bots have their own computer" : "Give your bots their own computer"}
					</p>
					<p className="kb-plan-card__description">
						{subscribed
							? "Your plan includes the computer, storage and every connector. Model costs stay with your own providers."
							: "One plan covers the computer your bots share, storage and every connector. Model costs stay with your own providers."}
					</p>
				</div>
				<Button
					variant="primary"
					size="sm"
					className="kb-plan-card__button"
					data-ref="kit-button"
					onClick={() => {
						flushSync(() => navigate({ name: "settings", section: "billing" }));
						showBilling();
					}}
				>
					{subscribed ? "Manage plan" : "Get started"}
				</Button>
			</div>
			<div className="kb-plan-card__art" aria-hidden>
				{(bots?.bots ?? []).slice(0, 4).map((bot) => (
					<span key={bot.id} className="kb-plan-card__avatar" data-avatar-box="">
						<BotAvatarView shape={bot.avatar.shape} color={bot.avatar.color} state="showcase" size={32} />
					</span>
				))}
			</div>
		</section>
	);
}

/** The usage page. */
export function Usage() {
	const {
		data: billing,
		error: billingError,
		reload: reloadBilling,
	} = useResource("billing", (api) => api.getBilling({}));
	const { data: usage } = useResource("usage", (api) => api.listUsage({ from: Date.now() - 30 * DAY }));
	const { data: bots } = useBots();
	// The server counts computer time per calendar month (UTC), from the moment this page opened.
	const [now] = useState(() => new Date());
	// Usage also covers archived bots, which the live list leaves out (the sidebar's archive request, shared).
	const { data: archived } = useResource("bots:archived", (api) => api.listBots({ archived: true }));
	// Only the plan card until billing loads: zero hours and $0.00 in credits would read as the account's real state.
	if (!billing)
		return (
			<>
				<PlanCard />
				{billingError ? (
					<p className="kb-usage-note">
						Couldn't load your usage.{" "}
						<Button variant="subtle" size="sm" onClick={reloadBilling}>
							Try again
						</Button>
					</p>
				) : null}
			</>
		);
	const used = billing?.computerHours.used ?? 0;
	const included = billing?.computerHours.included ?? 0;
	const percent = included ? Math.min(100, Math.round((used / included) * 100)) : 0;
	// The server counts computer time per calendar month (UTC): it starts again on the 1st.
	const resets = Math.max(
		1,
		Math.ceil((Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1) - now.getTime()) / DAY),
	);
	const month = utcMonth(now.getTime());
	const pace = paceOf({ ...month, now: now.getTime(), used, total: included });
	const plan = billing?.plan ?? "none";
	const subscribed = plan === "active" || plan === "trial";
	return (
		<>
			<PlanCard />
			<UsageChart rows={usage?.rows ?? []} />
			<SettingsSection
				title="Computer"
				hint={
					subscribed
						? "Hours are included with your plan. Past them, the computer runs on credits."
						: "Computer hours come with the plan, and its free trial includes some. Without a plan, the computer runs on credits."
				}
			>
				<div className="kb-usage-section" data-ref="usage-section">
					<div className="kb-usage-meter-card">
						<div className="kb-usage-meter" data-ref="usage-meter">
							<div className="kb-usage-meter__top">
								<div className="kb-usage-meter__header" data-ref="usage-meter-header">
									<span>Computer hours this month</span>
								</div>
								{/* With no hours included (no plan) a share means nothing: "0% used" beside hours used read as none. */}
								<div className="kb-usage-meter__value">
									<span className="kb-usage-meter__number">{included > 0 ? `${percent}%` : formatHours(used)}</span>
									<span className="kb-usage-meter__unit">
										{included > 0 ? `used · ${formatHours(used)} of ${formatHours(included)}` : "used, on credits"}
									</span>
								</div>
							</div>
							<div className="kb-usage-meter__bottom">
								{/* A bar needs a whole to fill: without included hours an empty one read as nothing used. */}
								{included > 0 && (
									<div
										className="kb-usage-meter__track"
										role="meter"
										aria-label={`Computer hours this month: ${percent}% used`}
										aria-valuemin={0}
										aria-valuemax={100}
										aria-valuenow={percent}
										data-ref="usage-meter-track"
									>
										<span className="kb-usage-meter__fill" style={{ width: `${percent}%` }} />
										<PaceMark percent={pace.percent} period="month" />
									</div>
								)}
								<span className="kb-usage-meter__caption">
									{included > 0 && pace.runsOutAt
										? `Included hours run out ${around(pace.runsOutAt, "month")} at this pace. `
										: ""}
									Resets in {resets === 1 ? "1 day" : `${resets} days`}
								</span>
							</div>
						</div>
						<div className="kb-usage-row kb-usage-spend">
							<div className="kb-usage-row__copy">
								<span>Spending limit</span>
								<span className="kb-usage-row__hint">
									Most credits the computer may use in a month. Bot purchases have their own limits in Payments.
								</span>
							</div>
							<SpendingLimit value={billing.spendingLimit ?? null} />
						</div>
					</div>
				</div>
			</SettingsSection>
			{/* After the bots load, so each row shows its bot's name rather than its id. */}
			{bots && archived && <ModelUse bots={bots.bots} archived={archived.bots} rows={usage?.rows ?? []} />}
		</>
	);
}

function formatHours(hours: number): string {
	return `${Math.round(hours * 10) / 10} h`;
}
