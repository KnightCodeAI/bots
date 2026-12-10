# 0109. Chats are linked by single-use hashed codes, tried before routing, consumed in the system scope

- Status: accepted
- Code: `packages/core/src/channels/linking.ts` (`issueLinkCode`, `consumeLinkCode`), `packages/core/src/channels/inbound.ts` (`telegramMessages`, `slackChannelPost`), `packages/core/src/channels/chat-apps.ts` (`chatAppMessages`, `codeOfAccount`)

## Context

A chat app webhook knows the chat, not the account. Linking a chat to the wrong account would let a stranger's chat
drive someone's bots, or let one account take over another's Slack channel.

## Decision

- The owner gets a code in Settings and sends it from the chat within ten minutes. Codes are single-use and stored
  hashed.
- Issuing a code runs in the account's scope; consuming it and routing run in the system scope, because the webhook
  cannot know the account until the code's row names it.
- Every incoming message is tried as a code first, so an already linked chat can be moved to another bot. Mentions of
  the app are stripped before the code is compared.
- In Slack, a code from an account that did not install the app in that workspace links nothing (the link is removed).
- For an app the owner runs on their own computer (iMessage), only that account's codes and chats count.

## Consequences

A leaked database row does not reveal live codes, a code cannot be replayed, and a workspace's channels can only be
linked by the account that installed the app there. Routing before trying the code would make a linked chat
impossible to relink; dropping the installer check lets any account claim a channel it can post in.
