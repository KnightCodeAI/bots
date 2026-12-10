// The pages library: every page, searchable, pinned ones first, with its owner bot and last update.
import { ChevronRight, FileText, Pin, Search } from "../../primitives/icons/index.ts";
import { BotAvatar } from "../../primitives/avatar/BotAvatar.tsx";
import { formatDay } from "../../framework/time.ts";
import { navigate, setViewParam, useViewParam } from "../../framework/routes.ts";
import { useBots, useResource } from "../../client/store.ts";
import { NotLoaded } from "../../primitives/settings-parts.tsx";

/** The library as it was when a page was opened from it (its search), for that page's back button. */
let lastPages = "/pages";
export const pagesHref = () => lastPages;

/** The view at /pages. The search lives in the address, so coming back from a page keeps it. */
export function PagesLibrary() {
	const query = useViewParam("q") ?? "";
	const setQuery = (value: string) => setViewParam("q", value || null, { replace: true });
	const { data, error, reload } = useResource("pages", (api) => api.listPages({}));
	const { data: bots } = useBots();
	const needle = query.trim().toLowerCase();
	const pages = (data?.pages ?? [])
		.filter((p) => !needle || p.title.toLowerCase().includes(needle))
		.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
	return (
		<div className="kb-view">
			<div className="kb-view__inner">
				<h1 className="kb-view__title">Pages</h1>
				<label className="kb-search-box kb-view__search">
					<Search size={14} className="kb-search-box__icon" aria-hidden />
					<input
						type="search"
						aria-label="Search pages"
						placeholder="Search pages"
						value={query}
						onChange={(e) => setQuery(e.target.value)}
					/>
				</label>
				{data === undefined ? (
					<NotLoaded error={error} onRetry={reload} />
				) : pages.length === 0 ? (
					<p className="kb-settings__hint">
						{needle ? `No pages match "${query}".` : "Pages your bots make show up here."}
					</p>
				) : (
					<ul className="kb-list">
						{pages.map((page) => {
							const owner = bots?.bots.find((b) => b.id === page.ownerBotId);
							return (
								<li key={page.id}>
									<a
										className="kb-list__row"
										href={`/pages/${encodeURIComponent(page.id)}`}
										onClick={(event) => {
											event.preventDefault();
											lastPages = query ? `/pages?${new URLSearchParams({ q: query })}` : "/pages";
											navigate({ name: "page", pageId: page.id });
										}}
									>
										{owner && (
											<span className="kb-list__avatar" data-avatar-box="">
												<BotAvatar bot={owner} size={24} />
											</span>
										)}
										<span className="kb-list__main">
											<span className="kb-list__title">
												<span className="kb-page__icon kb-page__icon--slot">
													{pageIcon(page.icon) ?? <FileText size={14} className="kb-page__icon-none" aria-hidden />}
												</span>
												{page.title}
											</span>
											<span className="kb-list__meta">
												{owner?.name ?? "A bot"} · Updated {formatDay(page.updatedAt)}
											</span>
										</span>
										{page.pinned && <Pin size={14} className="kb-list__pin" aria-label="Pinned" />}
										<ChevronRight size={14} className="kb-list__chevron" aria-hidden />
									</a>
								</li>
							);
						})}
					</ul>
				)}
			</div>
		</div>
	);
}

/**
 * A page's icon when it is one real character (an emoji), else none: an icon lost in an encoding round trip arrives as
 * "??" or U+FFFD and would print as such.
 */
export function pageIcon(icon: string | undefined): string | undefined {
	if (!icon || /^[?�\s]+$/.test(icon)) return undefined;
	return [...new Intl.Segmenter().segment(icon)].length === 1 ? icon : undefined;
}
