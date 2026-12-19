# 0062. State changes authenticated by cookie must come from the site's own origin

- Status: accepted
- Code: `apps/api/src/app.ts` (`crossOrigin`, `/api/*` and `/auth/*` middleware, `/auth/:provider/link`, `serverSignedIn`), `apps/api/src/composition.ts` (`desktopOrigin`)

## Context

The browser sends the session cookie on cross-site requests, so a malicious page could submit forms to `/api/*` or
`/auth/*` as the owner (CSRF). Some callers are legitimate yet not same-origin: the desktop app, sockets, and requests
that arrive through a proxy or tunnel.

## Decision

- A non-GET request to `/api/*` or `/auth/*` is refused (403 `forbidden_origin`) unless its `Origin` header is the
  request's own origin or `APP_ORIGIN`. `APP_ORIGIN` counts because, behind a proxy or tunnel, the request's address
  is not the site's.
- Exempt: WebSocket upgrades (they authenticate in band with a ticket in the first frame), requests with an
  `Authorization` header (a bearer session or ticket is never attached by the browser on its own), and
  `/auth/desktop/exchange` (the one-time code is the credential).
- Only the desktop renderer's origin (`DESKTOP_ORIGIN`) gets CORS, and only for calls that carry a ticket.
- Linking a sign-in provider is a form POST, not a GET, so the origin check applies to it.
- The return from an MCP server sign-in completes only if the signed-in account's own pending sign-in holds the
  `state`.
- The return from a Slack install completes only if the account that asked for it, named in the signed `state`, is the one
  signed in. Otherwise a stranger could send their own install link, and the Slack user who approves it would hand their
  direct messages to the stranger's account.
- The code Slack sends is exchanged before anything else is checked, signed out or not, whatever the `state`. Slack does
  not tie a code to a `state`, and the stranger writes the link, so a code left unused on any refusal could be finished
  with a fresh `state` of the stranger's own. The token of a refused install is dropped, not revoked, because the
  workspace's other installs share it. The return has no rate limit: refusing an exchange would leave its code usable.

## Consequences

Cookie sessions cannot be used across sites, and the desktop app and sockets still work. If linking were a GET, or
cookie-only requests were exempted, another site could attach its own provider identity to the owner's account.
