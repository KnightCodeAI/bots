# 0181. Teaching records no protected input and no pixels for the model

- Status: accepted
- Code: `packages/core/src/skills/teach.ts` (`Teaching.recordStep`, `describeStep`, `forgetDrafted`)

## Context

The owner can teach a task by demonstrating it on the bot's control screen while each step is recorded.

## Decision

Input typed through Protected input (passwords) is dropped before anything is stored. The drafting model reads each
step's event and the page's element snapshot, never a screenshot's pixels. The recording is deleted once the draft is
saved or discarded.

## Consequences

A demonstration never stores the owner's passwords. Recording all input would put credentials into a skill draft.
