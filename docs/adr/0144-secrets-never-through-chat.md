# 0144. A server that needs a token is added in Settings, never from chat

- Status: accepted
- Code: `packages/core/src/connectors/bot-apps.ts` (`addServerTool`)

## Context

`add_mcp_server` lets the owner add a remote MCP server by asking in chat and approving a card with its address.

## Decision

Only servers without a token are added from chat; one that needs a token is added in Settings, so the token never
passes through the conversation, the model or its transcript. The address is checked as the Settings form checks it
(https, a public host) when the owner approves.

## Consequences

Secrets stay out of model context and stored chat. Accepting a token in the tool's arguments would store it in the
transcript.
