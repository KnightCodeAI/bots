// A chart from its declarative spec, drawn by the client.
import type { PageBlock } from "@bots/protocol";
import { Chart } from "../../../shared/rich/Chart.tsx";

export function ChartBlock({ block }: { block: Extract<PageBlock, { type: "chart" }> }) {
	return <Chart spec={block.spec} />;
}
