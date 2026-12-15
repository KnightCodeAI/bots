import type { PageBlock } from "@heygofer/protocol";
import type { Sql } from "@heygofer/ports";
import { PageStore } from "./pages.ts";

type Widget = Extract<PageBlock, { type: "widget" }>;

export interface WidgetReaders {
	routineOutput(ref: string): Promise<string | undefined>;
	connectorRead(ref: string): Promise<unknown>;
	file(ref: string): Promise<string | undefined>;
}

function shape(view: Widget["view"], raw: unknown): unknown {
	if (view === "number") {
		const number = typeof raw === "number" ? raw : Number(String(raw ?? "").match(/-?\d+(\.\d+)?/)?.[0]);
		return Number.isFinite(number) ? number : null;
	}
	if (view === "list")
		return typeof raw === "string"
			? raw
					.split("\n")
					.map((line) => line.replace(/^[-*]\s*/, "").trim())
					.filter(Boolean)
					.slice(0, 100)
			: raw;
	if (typeof raw === "string") {
		try {
			return JSON.parse(raw) as unknown;
		} catch {
			return raw;
		}
	}
	return raw;
}

export async function refreshWidget(widget: Widget, readers: WidgetReaders, now = Date.now()): Promise<Widget> {
	let raw: unknown;
	try {
		raw =
			widget.source.kind === "routine"
				? await readers.routineOutput(widget.source.ref)
				: widget.source.kind === "connector"
					? await readers.connectorRead(widget.source.ref)
					: await readers.file(widget.source.ref);
	} catch {
		return widget;
	}
	if (raw === undefined) return widget;
	return { ...widget, data: shape(widget.view, raw) as never, refreshedAt: now };
}

export async function refreshPage(blocks: PageBlock[], readers: WidgetReaders, now = Date.now()): Promise<PageBlock[]> {
	return Promise.all(blocks.map((block) => (block.type === "widget" ? refreshWidget(block, readers, now) : block)));
}

export async function refreshRoutineWidgets(
	sql: Sql,
	accountId: string,
	ref: string,
	output: string,
): Promise<{ id: string; version: number }[]> {
	const pages = new PageStore(sql, accountId);
	const refreshed: { id: string; version: number }[] = [];
	const readers: WidgetReaders = {
		routineOutput: async (wanted) => (wanted === ref ? output : undefined),
		connectorRead: async () => undefined,
		file: async () => undefined,
	};
	for (const summary of await pages.list()) {
		const page = await pages.get(summary.id);
		if (
			!page?.blocks.some(
				(block) => block.type === "widget" && block.source.kind === "routine" && block.source.ref === ref,
			)
		)
			continue;
		const blocks = await refreshPage(page.blocks, readers);
		const updated = await pages.update(page.id, { kind: "bot", botId: page.ownerBotId }, { blocks });
		refreshed.push({ id: updated.id, version: updated.version });
	}
	return refreshed;
}
