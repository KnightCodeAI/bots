# 0102. A model silent for 20 s (60 s when thinking) before its first output is switched or reported

- Status: accepted
- Code: `packages/core/src/bots/quick-to-answer.ts` (`FIRST_OUTPUT_MS`, `FIRST_OUTPUT_THINKING_MS`, `quickToAnswer`, `SilentModelWatch.onSilent`)

## Context

A provider that hangs before sending anything leaves the chat waiting until the provider itself times out, often
minutes later. Some providers think silently, so a long silence at a high reasoning level is normal.

## Decision

Watch only the time to the first output (text, thinking or tool call). At 20 seconds, or 60 when reasoning is
medium, high or xhigh, ask the run: if a backup model exists, end the request as an error so the run's usual backup
step moves to the next model; otherwise tell the chat the model is slow and keep waiting. Silence after the first
output belongs to the separate stuck guard.

## Consequences

Hung providers cost seconds, not minutes, when a backup exists. Without a backup nothing is cancelled. Using one
short timeout for thinking requests would abandon models that are working; applying this watch after the first
output would duplicate and fight the stuck guard.
