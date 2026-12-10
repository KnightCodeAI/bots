# 0076. Untrusted HTML is served from the sandbox origin or as a sandboxed response, never as the app

- Status: accepted
- Code: `apps/api/src/app.ts` (`createApp` sandbox middleware, `servePanel`, `sharedPageResponse`)

## Context

MCP App panels and pages shared by link contain HTML and scripts that the account's bots or third-party servers wrote.
If that code ran on the app's origin, it could read the session cookie and call the API.

## Decision

- Requests to the sandbox origin serve only panels: no API, no session, no web app and no health check. A panel is
  named by a signed token in its path, and it may be framed only by the web app, the desktop app and the
  `PANEL_ANCESTORS` origins.
- A page shared by link (`/p/:token`) is sent with a CSP sandbox (scripts only, an opaque origin), so it cannot use
  the site's cookies or API even when opened directly.

## Consequences

Panel and page code is isolated from the owner's session. If a route were added on the sandbox origin, or the shared
page lost its sandbox header, bot-written code could act as the owner.
