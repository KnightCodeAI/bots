# 0023. Every bot gets the management tools, gated by the owner

- Status: accepted
- Code: `packages/adapters/src/bots/fleet.ts` (`offerFleet`, `fleetDeps` `allowed` and `propose`), `packages/core/src/groups/fleet.ts` (`INSTRUCTIONS_MAX`, the management tools)

## Context

The management tools let a bot create bots, change groups, schedule routines for bots it manages, replace their
instructions and change their model. The original spec gave them only to a "Chief of Staff" bot. Text from outside
(a web page, an email, another bot) can carry instructions aimed at these tools.

## Decision

The owner decided on 2026-11-23 that every bot has them, under three limits:

- They are offered only in runs the owner started: not in a routine's run, and not once outside text entered the run.
- Outside text may enter after they were offered; from then on each call refuses (`allowed` checks the run's outside
  mark).
- Replacing instructions and setting the model always go to the owner as an approval with the full change
  (`alwaysAsk: true`), in every approval mode.

The rejected alternative was a single privileged bot.

A bot manages only bots it created or the owner assigned to it. Replacing instructions (with the version it read) or
changing a model always becomes an approval card showing the full change, in every approval mode. The tools are offered
only in runs the owner started. They cannot delete bots, read or change credentials, or touch other bots. Instructions
over 20,000 characters are refused rather than cut, so the owner approves exactly what lands.

## Consequences

Any bot can manage the fleet when the owner asks it directly. Dropping the outside check or `alwaysAsk` lets a page
or a message rewrite another bot's instructions or model without the owner seeing it.
