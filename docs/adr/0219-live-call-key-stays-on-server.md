# 0219. A live call's OpenAI key never reaches the page

- Status: accepted
- Code: `packages/ui/src/features/chat/voice/LiveCallBar.tsx`

## Context

A live call streams the microphone to OpenAI's realtime voice over WebRTC. The simplest client would hold the
owner's OpenAI key and open the session itself.

## Decision

The server creates the session with the owner's key and hands requests from it to the bot. The page holds only the
media and a data channel that shows captions and can hang up.

## Consequences

The key cannot leak from the browser, and the bot's tools run on the server as in any chat. Moving session creation
into the page would expose the owner's key to any script in it.
