# 0116. browser_run programs reach the page only through the bot's checked tools

- Status: accepted
- Code: `packages/core/src/computers/browser-run.ts` (`browserRunTool`, `BROWSER_RUN_STEPS`, `BROWSER_RUN_MS`)

## Context

browser_run lets the bot drive its browser with a short JavaScript program (a known sequence, or a loop over results)
in one call. A program written by the model is untrusted code, and every guard on the browser (site check, computer
check, computer card, purchase guard) lives on the browser tools.

## Decision

The program runs in a QuickJS sandbox with no network, files, timers or modules. Its only capability is a `page`
object whose every call is the same tool call the bot could make itself (browser_navigate, browser_act, browser_page,
browser_snapshot), so each step passes the same checks. A step that waits for the owner stops the program and ends the
turn; a failed step throws in the program. Programs are limited to 40 page calls and 120 s.

## Consequences

A program cannot do anything the bot could not do step by step. Giving the sandbox a direct browser handle or network
would bypass every browser guard.
