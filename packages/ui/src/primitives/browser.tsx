import type { CatalogEntry } from "@heygofer/protocol";
import { type ReactNode, useState } from "react";
import { ChevronDown, Search } from "./icons/index.ts";
import { Dialog } from "./Dialog.tsx";
import { Menu, MenuItem } from "./Menu.tsx";
import { navigate } from "../framework/routes.ts";

const VISIBLE_CHIPS = 5;

export function AppTile({ entry, size = 40 }: { entry: Pick<CatalogEntry, "name" | "icon">; size?: number }) {
	const [failedIcon, setFailedIcon] = useState<string>();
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
	tag?: string;
	detail?: string;
	href?: string;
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
