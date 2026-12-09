# 0203. The default judge is a fixed model, not the bot's model

- Status: accepted
- Code: `apps/evals/src/environment.ts` (`defaultJudgeFor`)

## Context

Runs are compared across models (`models a b`), revisions (`refs`, `gate --baseline`) and nights. A judge decides every
criterion a code check cannot. If the judge were the model under test, a run of model A and a run of model B would be
graded by different judges, and a model would grade its own work.

## Decision

Without `--judge`, the judge is `anthropic/claude-sonnet-5-5` when an Anthropic key is set, then the same model through
OpenRouter, whatever `--model` is. Only when neither key exists does it fall back to the bot's own model, so a run is
still possible. CI passes the same judge explicitly.

## Consequences

Scores stay comparable across models and over time, at the cost of needing a second provider key. Defaulting the judge
to `--model` would make model comparisons measure the judges as much as the bots, and let self-grading inflate scores.
