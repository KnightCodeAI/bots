# 0067. A bot that is waiting on the owner always hears the answer, including a no

- Status: accepted
- Code: `apps/api/src/routes/index.ts` (`answerApproval`, `COMPUTER_DENIED_NOTE`), `apps/api/src/routes/computer.ts` (`setControl`, `CONTROL_HANDED_BACK`)

## Context

Some cards end the bot's turn and promise that it will hear back. Examples: the computer-use approval card, and the
owner taking control of the bot's screen. If the answer only changes the card, the bot never runs again.

## Decision

A deny on a `computer.use` approval sends the bot a note (`tellBot`). Handing control back sends
`CONTROL_HANDED_BACK` to a bot that tried its screen while the owner held it. Both are follow-up inputs that start
the bot again.

## Consequences

The bot continues or reconsiders without the owner typing anything. If these notes were removed, the bot would wait
forever after a no or after a takeover. Types do not catch that, because the card state is still correct.
