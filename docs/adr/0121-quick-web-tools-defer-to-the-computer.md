# 0121. When the owner asks for the computer, web_fetch and web_search point there

- Status: accepted
- Code: `packages/core/src/computers/computer-asked.ts` (`asksForComputer`, `QUICK_WEB_TOOLS`, `onComputerText`)

## Context

A bot has quick web tools (`web_fetch`, `web_search`) and a computer with a browser. Models prefer the quick tools.
Example: the owner says "use your browser and tell me the price on this page"; the bot calls web_fetch and answers
without opening its browser, which is not what was asked (the owner may want to watch, or the page needs a session).

## Decision

While the latest user message asks for the computer, its browser or its screen (and does not say not to), web_fetch
and web_search do not run: they answer with where to do it on the computer instead.

## Consequences

A false positive costs one redirected call. Removing the check makes the bot ignore an explicit instruction.
