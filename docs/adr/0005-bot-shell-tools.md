# 0005. The bot's bash tool names its computer and points at edit; edit itself is deferred

- Status: accepted
- Code: `packages/adapters/src/bots/bot-computer.ts` (`botComputer`, the `checked` tool list)

## Context

Bots asked to run something on the owner's own PC reached for `bash`, which runs on the bot's cloud computer. Bots
editing files used `sed` or `echo` because `edit` was deferred (loaded through `tool_search`) and out of sight.

## Decision

`bash`'s description is extended: it runs on the cloud computer, `run_on_my_computer` is for the owner's PC, and files
are edited with `edit` via `tool_search`, not `sed`. `edit` stays deferred because it is the largest tool definition and
only bots that edit code need it.

## Consequences

Context stays small for most bots while editing bots still find `edit`. Dropping the description text brings back the
wrong-machine and `sed`-editing behaviour observed before; un-deferring `edit` costs context on every run.
