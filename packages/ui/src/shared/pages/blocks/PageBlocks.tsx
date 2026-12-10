import type { PageBlock } from "@bots/protocol";
import { ErrorBoundary } from "../../../primitives/ErrorBoundary.tsx";
import { BlockView } from "./BlockView.tsx";

/** A block page's blocks, each drawn on its own, so one that fails leaves the rest showing. */
export function PageBlocks({ blocks, pageId, botId }: { blocks: readonly PageBlock[]; pageId: string; botId: string }) {
	return (
		<div className="kb-page__blocks">
			{blocks.map((block) => (
				<ErrorBoundary key={block.id} fallback={<p className="kb-settings__hint">This block could not be shown.</p>}>
					<BlockView block={block} pageId={pageId} botId={botId} />
				</ErrorBoundary>
			))}
		</div>
	);
}
