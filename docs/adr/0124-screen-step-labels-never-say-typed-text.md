# 0124. Screen step labels name the kind of step and the site, never what was typed

- Status: accepted
- Code: `packages/core/src/computers/screen-step.ts` (`browserStepLabel`, `desktopStepLabel`)

## Context

While a bot works, the owner's screen shows a few words by its pointer ("Opening github.com", "Clicking", "Typing").
The screen may be shared or seen by someone next to the owner, and what a bot types can be private (a message, an
address, a code), as can a script it runs in the page.

## Decision

A label says only the kind of step and, for navigation, the page's site. It never includes typed text or a script.

## Consequences

The owner sees less detail ("Typing", not what). Adding the typed text to a label for more context leaks private
input to anyone watching the screen.
