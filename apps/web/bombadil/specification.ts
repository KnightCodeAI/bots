// Properties of the web app on the fake backend that must hold whatever a user clicks, types or navigates to, in any
// order. Bombadil (https://github.com/antithesishq/bombadil) explores the app at random and reports the first state
// that breaks one, with the actions that led there. CI runs it (`bombadil` in .github/workflows/ci.yml); see
// apps/web/bombadil/README.md to run it yourself. Bombadil bundles this file itself; nothing here type-checks it.
import { always, eventually, extract, now } from "@antithesishq/bombadil";
import { isAction } from "@antithesishq/bombadil/actions";
import { lastAction } from "@antithesishq/bombadil/browser/defaults/actions";

// Bombadil's own properties: no uncaught exceptions, unhandled promise rejections, console errors or HTTP errors.
// Its actions: clicks, typing, scrolling, back, forward and reload.
export * from "@antithesishq/bombadil/browser/defaults";

type State = { document: Document };

const text = (state: State, selector: string) => state.document.querySelector(selector)?.textContent?.trim() ?? "";

/** The screen for an address the app does not know. */
const nothingHere = extract((state: State) => text(state, "h1.kb-view__title") === "Nothing here");
/** A reply is streaming: the composer's Stop button shows. */
const streaming = extract((state: State) =>
	[...state.document.querySelectorAll("button")].some((button) => button.getAttribute("aria-label") === "Stop"),
);
/** The app rendered something: an empty root is a crash React swallowed. */
const rendered = extract((state: State) => (state.document.getElementById("root")?.childElementCount ?? 0) > 0);

/**
 * Every link and button leads somewhere real: a click never lands on the not-found screen. Only clicks count: the fake
 * backend starts over on a reload, so reloading a bot made in this session finds nothing, as it should.
 */
export const noDeadLinks = always(() => {
	const action = lastAction.current;
	return !(action !== null && isAction(action, "Click") && nothingHere.current);
});

/** The app never stays blank: whatever happened, within 10 seconds it shows something again. */
export const neverStaysBlank = always(eventually(() => rendered.current).within(10, "seconds"));

/** A streaming reply always finishes: Stop goes away within 60 seconds of showing. */
export const repliesFinish = always(
	now(() => streaming.current).implies(eventually(() => !streaming.current).within(60, "seconds")),
);
