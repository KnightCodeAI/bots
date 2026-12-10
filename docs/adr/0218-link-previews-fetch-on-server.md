# 0218. Link previews are fetched by the server

- Status: accepted
- Code: `packages/ui/src/features/chat/LinkPreview.tsx`

## Context

A reply's first bare link gets a small card with its title, site and description. The page behind it is whatever the
bot or outside text put there.

## Decision

The preview is fetched server-side and the browser only renders the returned fields; it never loads the linked page.

## Consequences

Opening a chat does not reveal the owner's address to arbitrary sites or run their content. Fetching in the browser
would leak that and is also blocked by CORS on most sites.
