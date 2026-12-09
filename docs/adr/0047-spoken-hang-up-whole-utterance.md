# 0047. A spoken hang-up counts only when the whole utterance is the request

- Status: accepted
- Code: `packages/adapters/src/voice/live-call.ts` (`HANG_UP_LEAD`, `HANG_UP`, `spokenHangUp`)

## Context

On a live call, the owner's words are checked for a request to hang up before they go to the bot. A substring match
on "hang up" or "end the call" would end the call on "don't hang up" or "how do I end the call?".

## Decision

Strip filler words from the start ("okay, thanks, bye"), then require the rest to be only a hang-up request with
optional politeness around it, anchored at both ends. Anything else goes to the bot as an ordinary message. We
rejected asking the voice model to decide, because a wrong hang-up is costly and the regex is predictable.

## Consequences

Some genuine requests phrased unusually ("I'm done, you can go") reach the bot instead of ending the call; the
owner can still press hang up. Loosening the anchors makes the call end on questions and negations. `spokenHangUp`
has no test today, so the phrases above should become one.
