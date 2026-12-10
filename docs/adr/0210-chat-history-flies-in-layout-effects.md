# 0210. The message stack's flights start in layout effects

- Status: accepted
- Code: `packages/ui/src/features/chat/ChatHistory.tsx` (`ChatHistory`)

## Context

Opening and closing "Your messages" flies each bubble between the stack and its spot in the transcript while the
backdrop fades. The backdrop starts fading on the frame that renders `closing`.

## Decision

The effects that start the flights, focus the newest message and fly home are `useLayoutEffect`, so the bubbles lift
off on the same frame as the backdrop. A plain effect runs after paint and left them sitting in the stack for about
three frames.

## Consequences

The animation stays in step with the backdrop. Moving these to plain effects, or to a wrapper that runs after paint,
brings back the visible stall; no test catches it.
