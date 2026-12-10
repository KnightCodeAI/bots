# 0125. Security checks are waited out, never answered

- Status: accepted
- Code: `packages/core/src/computers/security-check.ts` (`waitOutCheck`, `waitOutBlock`, `CHECK_*`, `BLOCK_WAIT_MS`)

## Context

Sites put "checking your browser" interstitials, CAPTCHAs and block pages in front of the bot. Most interstitials
clear by themselves in a few seconds; telling the owner about each one would interrupt them for nothing. Solving a
CAPTCHA or bypassing a check is not something the bot may do.

## Decision

A self-clearing check is looked at again every 3 s for up to 45 s, with one reload at 20 s, before the bot hears of it.
A CAPTCHA on an ordinary page goes to the owner at once. A block page or 403 is reloaded once and looked at for 9 s, in
case it was a passing rate limit, and otherwise reported to the bot as blocked. Nothing here answers a check: it only
looks and reloads.

## Consequences

Most checks never reach the owner, at the cost of up to 45 s of waiting. Adding code that clicks or answers a check
changes the product's stance on site protections and is out of bounds.
