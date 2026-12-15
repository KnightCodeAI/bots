# 0201. Evals call the product's own code for decisions and the style standard

- Status: accepted
- Code: `apps/evals/src/decisions/run.ts` (`evaluate`), `apps/evals/src/product.ts` (`abilitiesText` use)

## Context

Two parts of the evals hold the bot to a rule the product also holds: the decision cases (should this action run or ask
the owner first) and the product criteria (the style the bot is told to write in). Both could be reimplemented in the
eval: a prompt that mimics Auto-Review, a copied style guide.

## Decision

The decision cases go through the product's own functions with a live model behind them: `decideWhy` in Auto mode for
Auto-Review cases and in Never ask mode for rules cases, `decideSite`, `decideComputerAction`, the note review, and the
direct-chat approval reader (which needs no model). The checks the product makes in code before any model call are
therefore measured too, and `modelCalls` records whether a model was asked at all. The product criteria are built from
`abilitiesText` in `@heygofer/core/bots`, the instructions HeyGofer gives every bot. A copy in the eval was rejected because it
drifts: the eval would then score a decision path or a standard that no longer ships.

## Consequences

A change to the product's decisions or instructions changes the score on the next run with no eval edit. The evals
depend on core's exports and break when they are renamed. Replacing these calls with eval-side prompts or text would
make passing scores say nothing about what users get.
