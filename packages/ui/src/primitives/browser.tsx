// The browsing layout of the apps catalog and the skills library, and the app tile shown wherever an app is named:
// a page-sized dialog, a search row, filter chips, titled sections of rows.
import type { CatalogEntry } from "@bots/protocol";
import { type ReactNode, useState } from "react";
import { ChevronDown, Search } from "./icons/index.ts";
import { Dialog } from "./Dialog.tsx";
import { Menu, MenuItem } from "./Menu.tsx";
import { navigate } from "../framework/routes.ts";

/** Categories shown as chips before the rest go under More. */
const VISIBLE_CHIPS = 5;

/** The app's tile: its logo, or its initial if the logo is missing or cannot load. */
export function AppTile({ entry, size = 40 }: { entry: Pick<CatalogEntry, "name" | "icon">; size?: number }) {
	const [failedIcon, setFailedIcon] = useState<string>();
	// Marked like an avatar so screenshot comparisons leave the artwork out.
	return (
		<span
			className="kb-app-tile"
			data-app-icon={entry.icon}
			style={{ width: size, height: size, borderRadius: Math.round(size * 0.275) }}
			aria-hidden
		>
			{entry.icon && failedIcon !== entry.icon ? (
				<img
					className="kb-app-tile__image"
					src={entry.icon}
					alt=""
					width={size}
					height={size}
					referrerPolicy="no-referrer"
					onError={() => setFailedIcon(entry.icon)}
				/>
			) : (
				<span className="kb-app-tile__glyph" style={{ fontSize: size * 0.42 }}>
					{entry.name.slice(0, 1)}
				</span>
			)}
		</span>
	);
}

/** The 900 x 702 browsing dialog: a title row with a side button, then the caller's content. */
export function BrowserDialog({
	title,
	side,
	onClose,
	children,
}: {
	title: string;
	side?: ReactNode;
	onClose: () => void;
	children: ReactNode;
}) {
	return (
		<Dialog
			open
			onOpenChange={(open) => !open && onClose()}
			title={title}
			bare
			width={900}
			closeSize={28}
			className="kb-browser"
			dataRef="dialog"
		>
			{/* A page-sized browser: while open it is the page's main content (everything behind it is inert). */}
			<div className="kb-browser__body" role="main">
				<div className="kb-browser__head">
					<h2 className="kb-browser__title" data-ref="dialog-title">
						{title}
					</h2>
					{side && <div className="kb-browser__head-side">{side}</div>}
				</div>
				{children}
			</div>
		</Dialog>
	);
}

/** The search field and an action beside it. */
export function SearchRow(props: {
	label: string;
	placeholder: string;
	value: string;
	onChange: (value: string) => void;
	side?: ReactNode;
}) {
	return (
		<div className="kb-browser__search-row">
			<label className="kb-search-box">
				<Search size={14} className="kb-search-box__icon" aria-hidden />
				<input
					type="search"
					aria-label={props.label}
					placeholder={props.placeholder}
					value={props.value}
					onChange={(event) => props.onChange(event.target.value)}
					data-ref="search"
				/>
			</label>
			{props.side}
		</div>
	);
}

/** Filter chips; past five, the rest go under More. */
export function Chips({
	label,
	value,
	onChange,
	items,
}: {
	label: string;
	value: string;
	onChange: (value: string) => void;
	items: { value: string; label: string }[];
}) {
	const shown = items.slice(0, VISIBLE_CHIPS + 1);
	const rest = items.slice(VISIBLE_CHIPS + 1);
	// The first inactive chip is marked for the screenshot tests.
	const firstInactive = shown.findIndex((item) => item.value !== value);
	return (
		<div className="kb-chips" role="group" aria-label={label}>
			{shown.map((item, index) => {
				const active = item.value === value;
				const ref = active ? "chip-active" : index === firstInactive ? "chip" : undefined;
				return (
					<button
						key={item.value}
						type="button"
						className="kb-chip-filter"
						aria-pressed={active}
						data-ref={ref}
						onClick={() => onChange(item.value)}
					>
						{item.label}
					</button>
				);
			})}
			{rest.length > 0 && (
				<Menu
					label="More categories"
					trigger={
						<button type="button" className="kb-chip-filter" aria-pressed={rest.some((r) => r.value === value)}>
							More <ChevronDown size={16} />
						</button>
					}
				>
					{rest.map((item) => (
						<MenuItem key={item.value} onSelect={() => onChange(item.value)}>
							{item.label}
						</MenuItem>
					))}
				</Menu>
			)}
		</div>
	);
}

/** A titled group of rows, two to a line, with View all when there are more. */
export function Section({
	title,
	more,
	empty,
	children,
}: {
	title: string;
	more?: () => void;
	empty?: string;
	children: ReactNode;
}) {
	const list = Array.isArray(children) ? children : [children];
	if (list.length === 0 && !empty) return null;
	return (
		<section className="kb-browser__section">
			<div className="kb-browser__section-head">
				<h3 className="kb-browser__section-title" data-ref="section-title">
					{title}
				</h3>
				{more && (
					<button type="button" className="kb-browser__more" onClick={more} data-ref="view-all">
						View all
					</button>
				)}
			</div>
			{list.length === 0 ? (
				<p className="kb-browser__empty">{empty}</p>
			) : (
				<ul className="kb-browser__grid">{children}</ul>
			)}
		</section>
	);
}

/** One row: an icon and name that open the item, and an action on the right. */
export function Row({
	icon,
	title,
	tag,
	detail,
	href,
	onOpen,
	action,
}: {
	icon: ReactNode;
	title: string;
	/** A short qualifier after the title (a skill's owner), kept out of the detail so truncation never hides it. */
	tag?: string;
	detail?: string;
	href?: string;
	/** Opens the item; with `href`, called just before it is followed. */
	onOpen?: () => void;
	action?: ReactNode;
}) {
	const content = (
		<>
			{icon}
			<span className="kb-browser__main">
				<span className="kb-browser__name">{title}</span>
				{tag && <span className="kb-browser__tag">{tag}</span>}
				{detail && (
					<span className="kb-browser__detail" title={detail}>
						{detail}
					</span>
				)}
			</span>
		</>
	);
	return (
		<li className="kb-browser__row" data-ref="app-row">
			{href ? (
				<a
					className="kb-browser__open"
					href={href}
					onClick={(event) => {
						event.preventDefault();
						onOpen?.();
						navigate(href);
					}}
				>
					{content}
				</a>
			) : (
				<button type="button" className="kb-browser__open" onClick={onOpen}>
					{content}
				</button>
			)}
			{action}
		</li>
	);
}
