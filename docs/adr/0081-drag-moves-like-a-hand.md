# 0081. A desktop drag moves the pointer in steps, after activating the window under it

- Status: accepted
- Code: `apps/computer/bridge/desktop.ts` (`DRAG_STEPS`, `desktopAction` case `drag`)

## Context

Web pages and apps detect a drag from a sequence of pointer events: the pointer arrives, the button goes down, the
pointer moves, the button goes up. `xdotool` can jump straight to the end, which many drag handlers ignore. And when
the window under the start point is not active, the first click only activates it, so the drag's start is lost.

## Decision

`desktopAction` moves to the first point, activates the window under it (`windowactivate --sync`), presses the
button as a separate event, then moves to each next point in `DRAG_STEPS` (8) intermediate moves with short pauses,
and releases.

Rejected: a single `mousedown`, `mousemove`, `mouseup` jump, which pages read as a click or ignore.

## Consequences

Drags work in pages and desktop apps the way a person's do, at the cost of a slower action. Removing the activation
or the intermediate steps makes drags silently do nothing in many apps; only the live drag eval would notice.
