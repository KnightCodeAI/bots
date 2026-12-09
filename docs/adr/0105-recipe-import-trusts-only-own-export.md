# 0105. Importing someone else's bot recipe offers memory and routines unticked, and never offers shared memory

- Status: accepted
- Code: `packages/core/src/bots/recipes.ts` (`importRecipe`, `ImportPlan`)

## Context

Recipes are portable bot JSON that other bot apps read and write. An import can come from the user's own export or
from another person. Another person's memory items are their facts, and their routines run on a schedule with the
importer's money and accounts.

## Decision

Import shows a plan the user ticks. From the user's own export everything starts ticked, and its profile facts are
also offered (unticked) to shared memory. From anyone else, memory and routines start unticked and nothing is ever
offered to shared memory. Routines always arrive paused and without triggers; plugins are matched to connectors by id.

## Consequences

A shared recipe cannot plant facts in every bot's shared memory or start running on a schedule unnoticed. Ticking
another person's memory by default, or importing routines with live triggers, would let a recipe act for the user
without their choice.
