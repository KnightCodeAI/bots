# 0110. Chat replies are matched to their request, never by time alone

- Status: accepted
- Code: `packages/core/src/channels/replies.ts` (`channelRequestId`, `replyAfterCard`, `waitAfterCard`, `voiceNotesAnswering`)

## Context

A chat app's message starts a run, and the chat waits in `channel_replies` for that run's answer. Chat apps redeliver
messages; a run can stop for a card and the owner's answer starts another run; several chats can be waiting on one bot
at once.

## Decision

- The request id is derived from the channel, chat and the app's message id, so a redelivery is the same request and
  starts no second run.
- When a run stops for a card, its chats wait for the run the owner's answer starts. That submission is remembered,
  because the owner may answer before the stopped run has ended, and that run's chat then joins it.
- Voice notes a bot posted are sent to a chat only when the note is tied to that chat's request (`entry.answers`), not
  because they were posted after it arrived.

A reply is marked done before it is sent, so a crash cannot send it twice. `sendWhenFree`
(`packages/adapters/src/network/send-when-free.ts`) therefore does the trying again, one message at a time, and only
when the service said "not now" (429 or 503) or the connection never opened: it waits as long as `Retry-After` asks, up
to a minute, and sends three times at most. A timeout or another 5xx may have posted the message, so it is not sent
again. Whatever the reason, a reply that did not get through leaves a line in the bot's chat with the reason. Before,
one 429 lost the answer and only the server's log knew.

## Consequences

Picking voice notes by time would send one chat's note to another chat; a random request id would answer a
redelivered message twice; dropping the remembered submission strands a chat when the owner answers quickly.
