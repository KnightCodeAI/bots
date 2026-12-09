import type { PageBlock } from "@bots/protocol";
import { Markdown } from "../../../shared/rich/Markdown.tsx";

export function TextBlock({ block }: { block: Extract<PageBlock, { type: "text" }> }) {
	return <Markdown className="kb-prose kb-page-text" text={block.text} />;
}
