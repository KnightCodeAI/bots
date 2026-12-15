import type { PageBlock } from "@heygofer/protocol";
import { ButtonBlock } from "./ButtonBlock.tsx";
import { ChartBlock } from "./ChartBlock.tsx";
import { FileBlock } from "./FileBlock.tsx";
import { ImageBlock } from "./ImageBlock.tsx";
import { TableBlock } from "./TableBlock.tsx";
import { TextBlock } from "./TextBlock.tsx";
import { WidgetBlock } from "./WidgetBlock.tsx";

export function BlockView({ block, pageId, botId }: { block: PageBlock; pageId: string; botId?: string }) {
	switch (block.type) {
		case "text":
			return <TextBlock block={block} />;
		case "table":
			return <TableBlock block={block} />;
		case "chart":
			return <ChartBlock block={block} />;
		case "image":
			return <ImageBlock block={block} />;
		case "file":
			return <FileBlock block={block} />;
		case "widget":
			return <WidgetBlock block={block} />;
		case "button":
			return <ButtonBlock block={block} pageId={pageId} botId={botId} />;
		case "html":
			return null;
	}
}
