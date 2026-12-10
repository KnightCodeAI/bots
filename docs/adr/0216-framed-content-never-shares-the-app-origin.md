# 0216. Framed screens and MCP panels keep their own origin

- Status: accepted
- Code: `packages/ui/src/features/computer/ScreenViewer.tsx` (`sandbox`, message check), `packages/ui/src/features/chat/McpAppFrame.tsx` (`PANEL_SANDBOX`, `isAllowed`)

## Context

The computer's screen and MCP App panels are iframes that need scripts, their own WebSockets and a stable origin for
`postMessage` checks. Their sandboxes therefore include `allow-same-origin`, which would be dangerous on the app's
own origin.

## Decision

Both load only from another origin: the screen from a short-lived capability URL, which (not the app's session
cookie) authorizes the document and its socket; a panel only from an https address `isAllowed` accepts, which
refuses the app's origin. Messages are taken only from that frame's window and origin.

## Consequences

The frames cannot read the app's cookies or storage, and no other window can spoof them. Dropping `isAllowed`, or
serving either from the app origin, would give their scripts the owner's session.
