# 0068. App panels and page buttons act only through the approval gate and only within their own bot

- Status: accepted
- Code: `apps/api/src/routes/connector.ts` (`appAction`, `mcpPanelMayCall`), `apps/api/src/routes/page.ts` (`pressPageButton`)

## Context

MCP App panels and code pages run third-party or bot-written code in the owner's browser. That code can call tools
(`tools/call`) or press buttons that run routines.

## Decision

- A panel's tool call goes through `gate` with `alwaysAsk: true`, so the owner approves every call, as for the
  model's own actions. A tool that the server marked as model-only is refused.
- A page button or page control runs as the owner's run under the same rules. An app action asks the owner first,
  and a routine runs only when it belongs to the page's own bot (anything else is a 404).

## Consequences

Code embedded in a panel or page cannot act on the owner's accounts without an explicit approval, and cannot reach
another bot's routines. If `alwaysAsk` were dropped, a standing grant could let a panel act silently.
