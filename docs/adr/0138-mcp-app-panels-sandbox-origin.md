# 0138. MCP App panels are served from a sibling sandbox origin under a strict CSP

- Status: accepted
- Code: `packages/core/src/connectors/mcp-apps.ts` (`sandboxOrigin`, `panelPolicy`, `panelToken`)

## Context

An MCP App ships interactive HTML that runs inside the product. It must not reach the user's session or the network.

## Decision

Panels are served from `https://sandbox-<app host>`: one label at the same level, so the domain's ordinary certificate
covers it, and a different origin, so a panel never reaches the app's cookies or storage (the session cookie is
host-only). The policy allows no network of its own, framing only by the web and desktop apps, and only inline or HTTPS
scripts and styles. The panel talks over postMessage, which the client checks against this origin. `SANDBOX_ORIGIN`
overrides it where the host has no sibling domain, as in local development. Panel links are signed and expire after an
hour.

## Consequences

A panel is isolated from the session even when its HTML is hostile. Serving panels from the app's origin would hand
them the session.
