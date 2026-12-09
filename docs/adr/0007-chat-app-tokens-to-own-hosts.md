# 0007. A chat app's token is sent only to that app's own file host

- Status: accepted
- Code: `packages/adapters/src/providers/messaging/slack/index.ts` (`slack().download`),
  `packages/adapters/src/providers/messaging/teams/index.ts` (`filesOf`)

## Context

Inbound messages carry file addresses that come from the message body. Fetching them needs the app's token (the
workspace's Slack bot token, the Teams app token). A crafted message could name an attacker's server, and a fetch
with the token attached would hand the token over.

## Decision

Attach the token only when the address is the platform's own host: `https://files.slack.com/` (or the configured
emulator) for Slack, and the same origin as the activity's verified `serviceUrl` for Teams. Any other address is
refused (Slack) or not offered as a file (Teams). Teams files that come with their own pre-signed `downloadUrl` are
fetched without a token.

## Consequences

A token never leaves for a third-party host. Loosening the host check (for example to any `https` URL) leaks
workspace tokens to whoever can post a message; no test covers the refused path.
