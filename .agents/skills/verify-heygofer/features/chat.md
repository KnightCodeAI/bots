# Chat

A user writes to a bot in its conversation and the bot's reply streams in below, with a Stop button while it streams.

## Sub-features

- `chat-send` sends the composer's text as the user's message.
- `chat-stream` shows the reply as it streams, and Stop while it does.
- `chat-done` leaves the finished reply with its message actions.

## How to get to it (user POV)

- Choose a bot in the sidebar's bot list.
- Open its address, such as `bots/reviewer`.

## Driving it with drive.ts

Preconditions:

- Baseline from `README.md`.

- **Open.** `node .agents/skills/verify-heygofer/scripts/drive.ts goto bots/reviewer`. The composer `textbox "Message"` has the placeholder "Message Reviewer".
- **Send.** `node .agents/skills/verify-heygofer/scripts/drive.ts fill --role textbox --name Message --value "Review PR 12"`, then
  `node .agents/skills/verify-heygofer/scripts/drive.ts press Enter`. An `article` with "You" and "Review PR 12" appears.
- **Streaming.** `node .agents/skills/verify-heygofer/scripts/drive.ts wait --role button --name Stop --exact`, then
  `node .agents/skills/verify-heygofer/scripts/drive.ts screenshot .verify/evidence/chat/streaming.png`.
- **Done.** `node .agents/skills/verify-heygofer/scripts/drive.ts wait --role button --name Stop --exact --gone --timeout 30000`. An `article` from
  "Reviewer" starts "On it. I'll pull the branch".
- **Proof.** `node .agents/skills/verify-heygofer/scripts/drive.ts snapshot --within main --out .verify/evidence/chat/replied.aria.txt` and
  `node .agents/skills/verify-heygofer/scripts/drive.ts screenshot .verify/evidence/chat/replied.png`.

## Gotchas

- The fake's reply is fixed per bot; check that it arrived, not its wording, unless the change is to the wording.
