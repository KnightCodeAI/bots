# 0045. Skill review steps are counted and claimed under the bot's row lock

- Status: accepted
- Code: `packages/adapters/src/bots/skill-review.ts` (`reviewSkills`)

## Context

At the end of each run, a bot with "Suggest skills" on logs its tool steps in `bot_meta` and, once `REVIEW_STEPS`
have gathered and no proposal waits, reviews them on its own model. Two processes can end runs of the same bot at the
same time; both would read the same count and both would review the same steps.

## Decision

The counter and log are read and written in one transaction after `SELECT 1 FROM bots WHERE id = $1 FOR UPDATE`, and
the review claims the steps in that transaction.

## Consequences

Each step is reviewed once and one proposal waits at a time. Dropping the lock looks harmless (the reads are simple)
but produces duplicate reviews and duplicate model spend under concurrency, which tests do not exercise.
