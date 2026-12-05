// The pieces every settings page is built from, as measured: a section with a small heading, a card, and rows with a
// title, an optional hint, and a control on the right. Titles carry a "copy link" button that shows on hover.
import { CircleAlert, Link } from "../icons/index.ts";
import type { CSSProperties, ReactNode } from "react";
import { Button } from "../primitives/Button.tsx";
import { CopyButton } from "../primitives/CopyButton.tsx";
import { Alert } from "../primitives/Feedback.tsx";
import { Textarea } from "../primitives/Input.tsx";

/** A stable anchor id for a title. */
export const anchorOf = (text: string) =>
	text
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");

/** Copies a link to this setting (the page with its anchor); the link icon morphs into a tick for a moment. */
export function CopyLink({ anchor, label }: { anchor: string; label: string }) {
	return (
		<CopyButton
			className="kb-copy-link"
			label={`Copy link to the ${label} setting`}
			icon={<Link size={14} />}
			text={() => `${location.origin}${location.pathname}#${anchor}`}
		/>
	);
}

/** A titled group; `action` sits at the right of the heading (Add rule). */
export function SettingsSection({
	title,
	hint,
	action,
	children,
}: {
	title?: string;
	hint?: string;
	action?: ReactNode;
	children: ReactNode;
}) {
	return (
		<section className="kb-set-section" id={title ? anchorOf(title) : undefined}>
			{(title || action) && (
				<div className={hint ? "kb-set-section__head kb-set-section__head--hint" : "kb-set-section__head"}>
					<div className="kb-set-section__titles">
						{title && (
							<div className="kb-set-section__title-row">
								<h3 className="kb-set-section__title">{title}</h3>
								<CopyLink anchor={anchorOf(title)} label={title} />
							</div>
						)}
						{hint && <p className="kb-set-section__hint">{hint}</p>}
					</div>
					{action}
				</div>
			)}
			{children}
		</section>
	);
}

/**
 * A setting written in your own words: the card is the field, so there is no box inside a box. It grows with what is
 * written. Save sits at the card's foot, off until the words change, so the card never jumps when typing starts;
 * Ctrl or Cmd+Enter saves too. Near the length limit the foot counts the characters.
 */
export function SettingsNote({
	label,
	value,
	saved,
	onChange,
	onSave,
	rows = 3,
	maxLength,
	placeholder,
	saveLabel = "Save",
}: {
	label: string;
	value: string;
	saved: string;
	onChange: (value: string) => void;
	onSave: () => void;
	rows?: number;
	maxLength?: number;
	placeholder?: string;
	saveLabel?: string;
}) {
	const dirty = value.trim() !== saved.trim();
	const nearLimit = maxLength !== undefined && value.length >= maxLength * 0.8;
	const count = new Intl.NumberFormat();
	return (
		<div className="kb-set-card kb-set-note">
			<Textarea
				className="kb-set-note__field"
				style={{ "--kb-note-rows": rows } as CSSProperties}
				aria-label={label}
				rows={rows}
				maxLength={maxLength}
				placeholder={placeholder}
				value={value}
				onChange={(event) => onChange(event.target.value)}
				onKeyDown={(event) => {
					if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey) || !dirty) return;
					event.preventDefault();
					onSave();
				}}
			/>
			<div className="kb-set-note__foot">
				{nearLimit && (
					<span className="kb-set-note__count">
						{count.format(value.length)} / {count.format(maxLength)}
					</span>
				)}
				<Button variant="primary" size="sm" disabled={!dirty} onClick={onSave}>
					{saveLabel}
				</Button>
			</div>
		</div>
	);
}

/** The rounded card rows sit in. */
export function SettingsCard({ children }: { children: ReactNode }) {
	return <div className="kb-set-card">{children}</div>;
}

/** One row. The first row on a page carries the measured refs. */
export function SettingsRow({
	title,
	hint,
	control,
	first,
}: {
	title: ReactNode;
	hint?: ReactNode;
	control?: ReactNode;
	first?: boolean;
}) {
	const anchor = typeof title === "string" ? anchorOf(title) : undefined;
	return (
		<div className="kb-set-row" id={anchor} data-ref={first ? "settings-row" : undefined}>
			<div className="kb-set-row__copy" data-ref={first ? "settings-copy" : undefined}>
				<div className="kb-set-row__title">
					<span>{title}</span>
					{anchor && <CopyLink anchor={anchor} label={title as string} />}
				</div>
				{hint && <span className="kb-set-row__hint">{hint}</span>}
			</div>
			{control && (
				<div className="kb-set-row__control" data-ref={first ? "settings-control" : undefined}>
					{control}
				</div>
			)}
		</div>
	);
}

/**
 * What a page shows before its data is there: nothing while it loads (a fast load should not flash a skeleton), and
 * once loading failed, what went wrong and a way to try again, instead of a blank page.
 */
export function NotLoaded({ error, onRetry }: { error: unknown; onRetry: () => void }) {
	if (!error) return null;
	return (
		<div className="kb-not-loaded">
			<Alert tone="danger" icon={<CircleAlert size={16} />} title="This page could not load">
				Check your connection, then try again.
			</Alert>
			<div>
				<Button size="sm" onClick={onRetry}>
					Try again
				</Button>
			</div>
		</div>
	);
}
