# 0137. A long app result is cut with a marker and kept for a day for read_result

- Status: accepted
- Code: `packages/core/src/connectors/long-results.ts` (`shownResult`, `readKeptResult`, `readResultTool`)

## Context

App tools can return megabytes. Truncating silently gave the bot JSON that stopped mid-value with no sign it was cut,
and the paging token or the rows it asked about could be past the cut.

## Decision

The bot sees the first 40,000 characters and a line saying where it was cut and how to read on. The whole result (up to
2,000,000 characters) is kept for a day in `bot_meta`, five per bot, so `read_result` works from any process.

## Consequences

Results stay within the context budget without losing data. Silent truncation brings back the misread JSON.
