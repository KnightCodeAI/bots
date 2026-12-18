# 0235. Old messages are shortened from a cut that moves only when the prompt cache has gone cold

- Status: accepted
- Supersedes: 0154 (its rule that the newest 30 messages are counted again before each request)
- Code: `packages/core/src/memory/context-rules.ts` (`oldMessageShortener`), `packages/core/src/agent/agent.ts`
  (`beforeRequest`), `packages/adapters/src/bots/host-extensions.ts` (`shorteners`)

## Context

A provider reads a request's prompt from its cache only up to the first byte that differs from the last request.
Counting the newest 30 messages again before each request moved the cut by one or two messages every step, so the
message just past it was shortened and every message after it was written to the cache again. A 60-step tool run on
the harness wrote 564,098 tokens to the cache and read 412,907.

## Decision

Each conversation keeps a cut: the 30th newest message when the cut was set, found again on each request by its role,
time, tool call and how many earlier messages share those. Messages before the cut are shortened by the 0154 rules; the
cut message and those after it go in full. The cut stays while requests keep coming within 5 minutes, the cache lifetime
most providers give, and is set again from the newest 30 messages on the first request after a longer pause, when the
cache is lost anyway. It is also set again once more than 120 messages follow it, or once the text after it passes
200,000 characters or the newest 30 messages' text plus 100,000, whichever is larger. So a run that never pauses sends
in full at most its newest 30 messages plus that much, and rewrites the cache about once every 90 messages, or every few
steps when each step reads a long page: with 20,000-character results the cut moves on 5 to 7 of 60 steps instead of
every step once the run passes 30 messages. Pages of 60,000 characters or more still move it every step. Pictures do not
count toward the characters: the rules shorten only text, and one screenshot would otherwise move the cut on every step.
A message's place is used, not its time, because times are not in order: a message queued while the bot works can be
older than the reply before it. The cut lives in each server process's memory, one store per bot that outlives the
bot being closed when idle and opened again for its next message, so a turn a minute after the last one keeps it. The
API and the worker each keep their own store, so a turn that lands in the other process, or one after a restart, sets
the cut again once. A store holds a few numbers per conversation and is kept until the process ends, deleted bots
included.

## Consequences

The same 60-step run writes 68,823 tokens and reads 1,591,524: one step pays to cache the run again, the others only
their own new messages. At Anthropic's prices (writes 1.25 times input, reads 0.1 times) its message input costs 67%
less. The bounds do not follow the model's context window, which the request hook does not know: on a small-window model
a busy run reaches compaction a little sooner. What was cut stays reachable with `read_history`.
