# 0070. A public API key acts like a chat sender, never like the owner

- Status: accepted
- Code: `apps/api/src/public-api.ts` (`mountPublicApi`, `publicOperations`, `WAIT_MAX_S`, `MCP_WAIT_MAX_S`), `apps/api/src/app.ts` (`mountPublicApi` call)

## Context

Scripts and other agents reach the account's bots through `/v1/*` and `/v1/mcp` with an API key (`Bearer kcb_…`). A
key is stored in places the owner controls less well than their passkey or session.

## Decision

- Work sent with a key reaches the bot the way a chat app's message does, so pause, usage caps and approvals all
  apply. A card that needs an answer waits for the owner in the app.
- A key can never answer an approval, read a credential or change a setting. The `/v1` routes authenticate with the
  key only, never with the cookie.
- A request waits for an answer for at most 120 s over REST and 50 s over MCP, because MCP clients often give up
  after a minute.

## Consequences

A leaked key can send work but cannot approve that work or exfiltrate secrets. If an owner route were exposed under
`/v1`, or the cookie were accepted there, a key, or a site that can send the cookie, could act as the owner.
