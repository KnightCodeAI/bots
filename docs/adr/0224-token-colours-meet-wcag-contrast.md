# 0224. Token colours are chosen for WCAG contrast, not only to match the reference

- Status: accepted
- Code: `packages/ui/src/framework/tokens/tokens.ts` (`colors.borderControl`, `userBubbleColors`)

## Context

Tokens are measured from the reference design. A few measured values fail contrast: a control's outline in light
mode, and white text on the owner's bubbles tinted with an orange, yellow, green or cyan bot.

## Decision

A control's identifying outline holds 3:1 against its surface (WCAG 1.4.11), and the orange, yellow, green and cyan
bubble fills run a shade darker than their avatar colours so white text holds 4.5:1 (WCAG 1.4.3).

## Consequences

Fields and the owner's messages stay legible for low-vision users. "Fixing" these values back to the avatar palette
or the measured outline would fail contrast; no test checks it.
