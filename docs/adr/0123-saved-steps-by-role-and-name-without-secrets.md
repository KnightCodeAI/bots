# 0123. Saved steps find elements by role and name and never keep secrets

- Status: accepted
- Code: `packages/core/src/computers/saved-steps.ts` (`StepRecorder.record`, `SECRET_FIELD`, `replaySteps`, `savedStepsTool`)

## Context

Saved steps let a bot replay a browser task it did once (sign in, download a statement) in one call, without the
model choosing each step. Page refs (`[12]`) are numbered per visit and change; an element's role and accessible name
mostly do not. Some typed text is a password or one-time code.

## Decision

- A step is recorded as an address opened or an act on an element known by role and name. A replay finds the element
  again by the same role and name, else by name, looking at the whole page once when needed, and stops where the page
  no longer matches, returning the page so the bot can continue by hand.
- Each replay step goes through the bot's own browser tools, so site checks, the computer card and site rules apply.
- Text typed into a field whose name looks secret (`SECRET_FIELD`) is never stored; the step is marked `secret` and a
  replay pauses there for the bot to fill it from the vault.

## Consequences

Replays survive layout changes that keep labels. Recording refs would break every replay; storing typed secrets would
put passwords in the bot's meta in plaintext.
