# 0046. The Slack app asks only for the scopes a feature needs, and old installs degrade instead of failing

- Status: accepted
- Code: `packages/adapters/src/providers/messaging/slack/index.ts` (`SCOPES`, `slack().send`, `channelName`)

## Context

Scopes are fixed when a workspace installs the app. Adding a scope later does not reach existing installs until
they reinstall. Each scope beyond the basics exists for one feature:

- `files:write`: chart pictures.
- `channels:read`: a linked channel's name in Settings.
- `reactions:read`: routines on an emoji reaction (Slack sends no `reaction_added` event without it).
- `reactions:write`: the bot's own emoji reaction to the owner's message, in place of a reply.
- `chat:write.customize`: in a chat shared by several bots, each answer posts under its bot's name.

## Decision

Keep `SCOPES` to that list, and make every feature tolerate an install that predates its scope: charts go as text
when the upload fails, a channel shows by id when its name cannot be read, and a shared chat's answer starts with
the bot's name when it cannot post under it (`canRename`); a reaction Slack refuses turns into a few words
of reply. We rejected forcing a reinstall when a scope is added.

## Consequences

Owners never lose a working install when the app grows. Removing a scope from `SCOPES` silently breaks its feature
for new installs; removing a fallback breaks the feature for older installs. Adding a scope requires a matching
fallback.
