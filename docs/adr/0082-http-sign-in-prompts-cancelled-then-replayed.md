# 0082. A site's own HTTP sign-in prompt is cancelled at once, then replayed with the vault login

- Status: accepted
- Code: `apps/computer/bridge/browser.ts` (`pageSession`, `Fetch.authRequired` and `Fetch.requestPaused` handlers,
  `httpSignIns`, `authTold`, `AUTH_WAIT_MS`), `apps/computer/bridge/page.ts` (`pendingAuths`, `navigate`)

## Context

A site that asks for HTTP Basic sign-in makes Chrome hold the request, and the navigation with it, until the
challenge is answered. If the bridge waited for the bot to fetch a login from the vault, the page and the bot's turn
would hang. The owner also needs a way to sign in by hand when the bot cannot.

## Decision

- `Fetch.authRequired` is answered with `CancelAuth` immediately; the prompt is recorded in `pendingAuths` and the
  bot is told to fill it from the vault.
- When the bot fills it, the Basic header is kept in memory per origin and added to that origin's requests through
  `Fetch.requestPaused`, and the page is navigated again.
- If the bot leaves it unfilled longer than `AUTH_WAIT_MS`, the next prompt from that site gets `Default`, so Chrome
  shows its own sign-in box on the screen for the owner.
- `navigate` does not await `Page.navigate` alone, because a pending prompt holds it until answered.
- Proxy challenges get `Default`: they belong to the computer's proxy, not the site.

Rejected: holding the challenge open until the vault fill (hangs the page) and always showing Chrome's box (the bot
could never sign in itself).

## Consequences

The bot never hangs on a sign-in prompt and the credentials never touch disk. Awaiting `Page.navigate` directly, or
answering prompts with `Default` from the start, brings back hangs or takes the bot out of the loop.
