# 0208. Code pages run in an opaque-origin frame with no network

- Status: accepted
- Code: `packages/protocol/src/page-frame.ts` (`PAGE_CSP`, `pageDocument`), `packages/ui/src/features/pages/PageFrame.tsx` (`PAGE_SANDBOX`), `apps/api/src/app.ts` (shared page response)

## Context

A code page is HTML and script a bot wrote, often from outside text. Run with the app's origin it could read the
session, call the API as the owner, or send data anywhere.

## Decision

The page document carries a CSP of `default-src 'none'`: inline scripts and styles, images, fonts and media only from
data, no forms, no base. The client loads it with a sandbox of scripts only, and a shared page is served with
`sandbox allow-scripts` and `frame-ancestors 'none'`. The page has an opaque origin, no cookies or app storage, and
reaches the app only by checked `postMessage` messages.

## Consequences

A page cannot fetch, exfiltrate or act as the owner; data reaches it inlined at build time. Adding
`allow-same-origin` or loosening `connect-src` would hand bot-written script the owner's session.
