import type { PageBlock } from "@heygofer/protocol";
import { Markdown } from "../../rich/Markdown.tsx";

export function TextBlock({ block }: { block: Extract<PageBlock, { type: "text" }> }) {
	return <Markdown className="kb-prose kb-page-text" text={block.text} />;
}
