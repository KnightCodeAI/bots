# 0209. The browser's speech recognizer only decides when a turn ends

- Status: accepted
- Code: `packages/ui/src/features/chat/voice/live-words.ts`, `packages/ui/src/features/chat/voice/VoiceCallBar.tsx` (`listenForTurn`), `packages/ui/src/features/chat/voice/turns.ts`

## Context

On a call the page must know when the owner has finished talking. Chrome and Edge have a built-in recognizer that
streams words as they are said; other browsers have none, and its accuracy is below the speech service the owner
configured with their own key.

## Decision

The recognizer's words are used only to judge how finished the turn sounds (`turnQuietMs`). What is sent is the
recorded clip, heard with the owner's key. Where the recognizer is missing or fails, the turn ends after a fixed
quiet.

## Consequences

Turn-taking is quicker where the browser helps, and what reaches the bot is the same everywhere. Sending the
recognizer's text instead would make messages browser-dependent and lower in quality.
