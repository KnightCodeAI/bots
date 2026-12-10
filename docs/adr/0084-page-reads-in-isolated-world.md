# 0084. Frame text is read in an isolated world

- Status: accepted
- Code: `apps/computer/bridge/page.ts` (`frameText`)

## Context

Reading a frame's text with a plain `Runtime.evaluate` runs in the page's own JavaScript world, where the page's
scripts can observe the read (patched prototypes, getters on `document.body`) and detect automation or return
different text.

## Decision

`frameText` creates an isolated world (`Page.createIsolatedWorld`, named `kb-read`) for the frame and evaluates
there, so the page's scripts cannot see or change the read.

Rejected: evaluating in the main world, which is simpler but visible to the page.

## Consequences

Reads stay invisible to bot-detection scripts. Switching to the main world gives sites a signal to block the bot and
a way to feed it different text; tests would still pass.
