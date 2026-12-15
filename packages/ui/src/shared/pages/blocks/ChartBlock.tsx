import type { PageBlock } from "@heygofer/protocol";
import { Chart } from "../../rich/Chart.tsx";

export function ChartBlock({ block }: { block: Extract<PageBlock, { type: "chart" }> }) {
	return <Chart spec={block.spec} />;
}
