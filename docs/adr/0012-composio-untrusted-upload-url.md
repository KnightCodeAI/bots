# 0012. File bytes go to Composio's upload address only over HTTPS and only to public hosts

- Status: accepted
- Code: `packages/adapters/src/providers/integration/composio/index.ts` (`ComposioClient.upload`, `uploadFetch`),
  `packages/adapters/src/connectors/settings.ts` (`publicOnlyFetch`)

## Context

To stage a file for a tool, Composio answers with a presigned upload URL, and we PUT the bytes there. That URL comes
from a third party's response; a bad or compromised answer could point at an internal address (the metadata service,
the database) and turn our server into a request forwarder.

## Decision

The server passes `uploadFetch`, a fetch that reaches public addresses only, as Composio's own SDK guards it, and the
upload refuses a URL that is not HTTPS (unless the configured API itself is plain HTTP, as the emulator is). We
rejected trusting the URL because it came from Composio.

## Consequences

An upload cannot reach private hosts. Dropping `uploadFetch` or the HTTPS check opens a server-side request forgery
path.
