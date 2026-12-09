# 0063. Link favicons are fetched by the server, for signed-in owners only

- Status: accepted
- Code: `apps/api/src/app.ts` (`/api/favicon/:host`, `siteIcon`)

## Context

The chat shows an icon next to links. If the browser loaded each icon from the linked site, every site a bot mentioned
would learn the owner's IP address and when they read the chat. A server endpoint that fetches icons, however, could
be abused as an open proxy.

## Decision

The API fetches the icon, so the browser never contacts the site. Only signed-in sessions may use the endpoint. It
fetches public addresses only and returns small raster images only. Anything else is a 404, and the link is shown
without an icon.

## Consequences

Reading a chat leaks nothing to the linked sites, and the endpoint is not an open proxy. If the session check or the
public-only rule were removed, the endpoint would become an anonymous SSRF and fetch proxy.
