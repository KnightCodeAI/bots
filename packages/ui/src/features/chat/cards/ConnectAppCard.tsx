// An offer to connect an app: its tile, name and a one-line reason, with Connect, and a footnote under the card.
import type { Card } from "@bots/protocol";
import { AppTile } from "../../../primitives/browser.tsx";
import { BadgeCheck } from "../../../primitives/icons/index.ts";
import { Button } from "../../../primitives/Button.tsx";
import { useResource } from "../../../client/store.ts";

type ConnectAppData = Extract<Card, { type: "connect-app" }>;

/** The connect card; the app's tile is its logo from the catalog, or its initial until that loads (or when it has none). */
export function ConnectAppCard({ card, onConnect }: { card: ConnectAppData; onConnect: () => void }) {
	const { data: catalog } = useResource("catalog", (api) => api.listCatalog({}));
	const icon = catalog?.entries.find((entry) => entry.id === card.appId)?.icon;
	return (
		<div className="kb-msg-card" role="group" aria-label={`Connect ${card.name}`} data-ref="connector-card">
			<section className="kb-msg-card__surface" data-ref="card">
				<div className="kb-connect-card">
					<span className="kb-connect-card__icon" data-ref="card-icon">
						{icon ? (
							<AppTile entry={{ name: card.name, icon }} size={44} />
						) : (
							<span className="kb-tool-icon" aria-hidden>
								{card.name.slice(0, 1)}
							</span>
						)}
					</span>
					<div className="kb-connect-card__text">
						<div className="kb-connect-card__title">
							<p className="kb-connect-card__name" data-ref="card-title">
								{card.name}
							</p>
							{card.verified && (
								<span className="kb-connect-card__verified" role="img" aria-label="Official">
									<BadgeCheck size={16} fill="currentColor" color="var(--kb-color-surface)" strokeWidth={2} />
								</span>
							)}
						</div>
						<div className="kb-connect-card__description" data-ref="card-subtitle">
							{card.description}
						</div>
					</div>
					<Button variant="primary" onClick={onConnect} data-ref="connector-card-button card-button">
						Connect
					</Button>
				</div>
			</section>
			{card.footnote && (
				<p className="kb-msg-card__footnote" data-ref="card-footnote">
					{card.footnote}
				</p>
			)}
		</div>
	);
}
