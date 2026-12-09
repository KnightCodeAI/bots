# 0128. After compaction, the next browser result is the whole page

- Status: accepted
- Code: `packages/core/src/computers/page-memory.ts` (`compactionKey`, `forgetPageOf`, `rememberingComputer`)

## Context

A browser step answers with only what changed on the page the bot last read; refs not shown are "as before". That
saves tokens while the full page is in the bot's context. Compaction replaces the history with a summary, so the page
the bot read is gone. Example: the bot read a form, the conversation is compacted, then it types into ref 14; the
diff says "[14] textbox changed" and nothing else, and the bot no longer knows what 14 or any other ref is.

## Decision

When a request's messages open with a new compaction summary, the bot is marked as having forgotten its page, and its
next browser result replaces the step's diff with a full snapshot. What the step did (the pointer, a dialog, a download)
is kept.

## Consequences

One larger result after each compaction. Without it the bot acts on refs it cannot see and guesses.
