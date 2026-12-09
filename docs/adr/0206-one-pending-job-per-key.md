# 0206. Timers are background jobs with one pending job per key

- Status: accepted
- Code: `packages/ports/src/jobs.ts` (`JobPayloads`, `jobKeys`)

## Context

Bots, computers and accounts need timers (alarms, renewals, retries) that survive process restarts.

## Decision

Each timer is a worker job with a job key (`bot-alarm:<botId>`, `computer-alarm:<computer>`, and so on); adding a job
with a key replaces the pending one, so each thing has one timer set to its earliest due time. Jobs that wait on a
provider that did not answer come back until their state matches.

## Consequences

Rescheduling never stacks duplicate timers. Adding jobs without keys would fire one alarm per change.
