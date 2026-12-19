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
- In Slack, a code from an account that did not install the app in that workspace changes nothing.
- A group chat or channel already linked to another account stays there: anyone in the room can post a code, so a code
  alone must not take the room. The room is told to unlink first. A direct chat does move, because only its owner can
  write in it.
- A code the app recognises is used up even when it is refused. Others in the room have read it, and whoever sends a live code
  from a direct chat speaks to that account's bots as the owner.
- Telegram gives a group a new id when it becomes a supergroup, and says so once. The link, its rules and the answers it
  waits for move to the new id, or the bots would go quiet and anyone in the group could link it afresh.
- For an app the owner runs on their own computer (iMessage), only that account's codes and chats count.

## Consequences

A leaked database row does not reveal live codes, a code cannot be replayed, and a workspace's channels can only be
linked by the account that installed the app there. Routing before trying the code would make a linked chat
impossible to relink; dropping the installer check lets any account claim a channel it can post in.
