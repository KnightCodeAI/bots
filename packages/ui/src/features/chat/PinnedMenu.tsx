import type { PinnedMessage } from "@heygofer/protocol";
import { Pin } from "../../primitives/icons/index.ts";
import { Menu, MenuItem } from "../../primitives/Menu.tsx";
import { setViewParam } from "../../framework/routes.ts";
import { useResource, useStore } from "../../client/store.ts";
import { formatStamp } from "../../framework/time.ts";

export const pinsKey = (botId: string) => `pins:${botId}`;

export function usePins(botId: string | undefined): PinnedMessage[] {
	const { data } = useResource(botId ? pinsKey(botId) : null, (api) => api.listPins({ botId: botId! }));
	return data?.pins ?? [];
}

export function usePinAction(botId: string | undefined) {
	const store = useStore();
	return botId
		? async (entry: { id: string; text: string; role: string; from?: string; createdAt: number }, pinned: boolean) => {
				const { pins } = pinned
					? await store.api.pinMessage({
							botId,
							entryId: entry.id,
							text: entry.text,
							mine: entry.role === "user" && !entry.from,
							...(entry.from ? { from: entry.from.slice(0, 300) } : {}),
							at: entry.createdAt,
						})
					: await store.api.unpinMessage({ botId, entryId: entry.id });
				store.set<{ pins: PinnedMessage[] }>(pinsKey(botId), () => ({ pins }));
			}
		: undefined;
}

function showEntry(entryId: string) {
	const row = document.querySelector(`[data-ref="transcript"] [data-entry="${CSS.escape(entryId)}"]`);
	if (!row) return setViewParam("entry", entryId);
	// A fresh attribute restarts the highlight's animation: off, a layout read so the browser sees it off, on again.
	row.removeAttribute("data-highlighted");
	void (row as HTMLElement).offsetWidth;
	row.setAttribute("data-highlighted", "");
	row.scrollIntoView({
		block: "center",
		behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
	});
}

export function PinnedMenu({ botId, botName }: { botId: string; botName: string }) {
	const pins = usePins(botId);
	if (pins.length === 0) return null;
	return (
		<Menu
			label="Pinned messages"
			align="center"
			trigger={
				<button
					type="button"
					className="kb-pinned"
					aria-label={`${pins.length} pinned ${pins.length === 1 ? "message" : "messages"}`}
					data-ref="pinned-button"
				>
					<Pin size={14} strokeWidth={1.75} aria-hidden />
					<span className="kb-pinned__count">{pins.length}</span>
				</button>
			}
		>
			{pins.map((pin) => (
				<MenuItem key={pin.entryId} onSelect={() => showEntry(pin.entryId)}>
					<span className="kb-pinned__item">
						<span className="kb-pinned__who">
							{pin.from ?? (pin.mine ? "You" : botName)} · {formatStamp(pin.at)}
						</span>
						<span className="kb-pinned__text">{pin.text}</span>
					</span>
				</MenuItem>
			))}
		</Menu>
	);
}
