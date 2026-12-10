# 0087. A tool that puts up an approval card ends the bot's turn

- Status: accepted
- Code: `packages/core/src/actions/action-tools.ts` (`END_TURN`, `gateResult`)

## Context

When a gated action needs the owner, the tool returns "waiting for approval" and the owner sees a card. If the model
then gets another request, it typically restates the card in prose ("I've asked you to approve sending the email to
Dana..."), which duplicates the card and can describe it wrongly.

## Decision

A gate result of `ask` returns `control: END_TURN` (`{ terminate: true }`), so no model request follows the tool round.
The engine ends the run only when every call of the round asks to terminate; if another call in the same round returned
a normal result, the model still reads it.

Rejected: letting the model continue and instructing it not to repeat the card (it often does anyway, and it costs a
model request).

## Consequences

The card is the single statement of what waits for the owner, and the turn costs one request less. Removing `END_TURN`
brings back a model message under every card.
