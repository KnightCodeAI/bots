import type { PageBlock } from "@heygofer/protocol";
import { ErrorBoundary } from "../../../primitives/ErrorBoundary.tsx";
import { BlockView } from "./BlockView.tsx";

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
