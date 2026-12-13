# 0232. A live call's delegation takes the words before its point on the session timeline

- Status: accepted
- Code: `packages/adapters/src/voice/live-calls.ts` (`LiveCalls#onSideband`, `#settle`, `heardPast`, `Call.spoke`,
  `DELEGATION_FALLBACK_MS`)

## Context

GPT-Live sends the owner's words as `session.input_transcript.delta` fragments and the voice's decision to hand work
over as `session.delegation.created`. The delegation carries no text, and no event marks a turn's transcript as
complete; the documented ordering between the last fragment and the delegation is none. What both carry is the session
timeline: a fragment has `start_ms` and `end_ms`, a delegation has `offset_ms`, and fragments arrive in order.

Example: "Add milk to my list." ends at 1900 ms, the delegation is at 2100 ms, and "Oh, and eggs." starts at 2300 ms.
A fixed 700 ms wait after the delegation sent "Add milk to my list. Oh, and eggs." as one request, though the voice
delegated before the eggs were said.

## Decision

- A delegation waits until a fragment ending after its `offset_ms` arrives, which proves every earlier fragment is in;
  it is then sent with the fragments that start before its offset. Fragments from the offset on start the next turn.
- A voice reply that starts after some of those words ended and before others began separates turns: the words
  before it were answered by the voice and are left out. Example: "How are you?" ends at 900 ms, the voice answers
  at 1000 ms, "Add milk." starts at 1500 ms; only "Add milk." is sent, even when its fragment arrives after the
  delegation. Speech of the voice that overlaps the owner's (a backchannel inside one of their fragments) or follows
  the delegation splits nothing. A backchannel in a pause between two fragments still splits the turn, as any
  output did before.
- Without timing fields, turns are split by arrival order as before: an owner's fragment arriving after the voice
  spoke starts a new turn.
- A delegation still waiting when the next one arrives is sent first, with what has been heard.
- `DELEGATION_FALLBACK_MS` sends the delegation with what has been heard when no later fragment comes, the usual case
  when the owner stops talking and waits, and when an event has no timing fields.

## Consequences

Words said after a delegation no longer join it, and a late last fragment is waited for whenever the owner keeps
talking. When they stop, the request still goes after the fallback, so a fragment later than that is still lost.
Ordering on output transcript fragments was rejected: their pipeline is separate from the input transcript's, so an
output fragment past the offset does not prove the input transcript caught up.
