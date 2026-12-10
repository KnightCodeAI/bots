# 0025. In an iMessage group, any "@" counts as calling the bot

- Status: accepted
- Code: `packages/adapters/src/providers/messaging/imessage/index.ts` (`imessage().verify`)

## Context

Groups on other chat apps reach the bot only when it is mentioned. iMessage has no mentions: BlueBubbles delivers
plain text with no entity pointing at the bot's Apple ID. Without a rule, the bot would either answer every group
message or never answer.

## Decision

Treat a group message as addressed to the bot when its text contains "@" anywhere (`mentioned: text.includes("@")`).
We rejected matching the bot's name, which owners rename and people misspell, and answering everything, which is
noisy in a family group.

## Consequences

People call the bot by typing "@" before its name. An email address in a message also wakes it. Changing the rule
changes when the bot speaks in every iMessage group; no test pins it.
