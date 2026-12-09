# 0033. Automatic preparation reads only what the owner allows and starts work only under their rule

- Status: accepted
- Code: `packages/adapters/src/bots/nudges.ts` (`botAppsReader` `allowed`, `ACCOUNT_ACCESS`, `startTask`)

## Context

Preparation runs without the owner present: an observer reads the bot's apps, mail and calendar and may start tasks.
Its inputs are outside text.

## Decision

- It calls only read tools whose permission is `auto`. The owner's Block list and rules are not consulted, because
  they govern actions and preparation takes none.
- Mail that gives access to an account (codes, resets, sign-in links) never reaches a model.
- `start_task` runs only when the owner wrote a notification rule; the queued run is marked as outside text, so every
  outward step in it asks the owner.

## Consequences

Preparation cannot act on the owner's behalf or leak access codes to a model. Letting it call tools that ask, or
starting tasks without a rule or without the outside mark, would let mail or app content drive actions unattended.
