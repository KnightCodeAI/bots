# 0100. A bot may only narrow its own powers, and changes nothing else while outside text is in the run

- Status: accepted
- Code: `packages/core/src/bots/update-bot.ts` (`updateBotFromChat`, `WidensPowers`, `OutsideText`, `updateBotTool`)

## Context

The `update_bot` tool lets a bot change its own settings from chat. A prompt injection in a web page or email could
ask the bot to widen its own powers or rewrite its instructions.

## Decision

From chat a bot may read its settings, turn computer access off, set approvals to "ask" (the strictest), add sites it
never opens, or restrict itself to a subset of sites it may open now. It may change its name, purpose, instructions,
model and thinking only when no outside text started or entered the run. Any widening (computer on, looser approvals,
more sites) is refused and belongs to the owner in the bot's settings.

## Consequences

Injected text can at worst make a bot more restricted. Allowing a widening from chat, or a profile change while
outside text is present, gives an injection a way to persist itself or escalate.
