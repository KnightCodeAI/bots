# 0117. browser_steps stops when the page's address changes

- Status: accepted
- Code: `packages/core/src/computers/browser-tools.ts` (`browserSteps`)

## Context

browser_steps runs several acts in one call so a form takes one call, not one per field. Refs belong to the page the
bot last saw. Example: steps are "type email into 14, click 20, type code into 31"; clicking 20 navigates, and ref 31
on the new page is some other element. Also, typing on a page the bot has not seen skips the check of what it types
where.

## Decision

Steps run in order, stop at the first failure (earlier steps stay done) and stop once the address changes, then return
a snapshot of the page as it is.

## Consequences

A multi-page flow takes one call per page. Continuing across navigation types into the wrong fields, possibly on
another site.
