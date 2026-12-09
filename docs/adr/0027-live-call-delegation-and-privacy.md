# 0027. A live call delegates every request to the bot, keeps the owner's key on the server and logs nothing said

- Status: accepted
- Code: `packages/adapters/src/voice/live-call.ts` (`LIVE_DATA_CHANNEL`, `liveInstructions`, `createLiveSession`),
  `packages/adapters/src/voice/live-calls.ts` (`LiveCalls`)

## Context

A live call uses OpenAI's live voice model over WebRTC. The voice model could answer and act on its own, but then
its work would bypass the bot's tools, memory and approvals. The session also needs the owner's OpenAI key, and
anything the browser holds can be read by page scripts or extensions. Calls carry private speech.

## Decision

- The voice delegates every request: the server holds a sideband WebSocket to the session, gathers what the owner
  said from the transcript, sends it to the bot as the owner's message, and returns the bot's answer for the voice
  to say.
- The key never leaves the server. The server creates the session and gives the browser only the SDP answer; the
  browser's data channel may send only `session.close` and hear only the call's state and transcript
  (`LIVE_DATA_CHANNEL`).
- Nothing said on a call is logged by the server.

We rejected an ephemeral client key, which still lets the browser drive the session, and letting the voice act
directly.

## Consequences

Calls behave like chat: approvals and tools apply. A browser compromise can hang up or read the transcript, nothing
more. Widening `allowed_client_events`, passing the key to the client, or adding a log of `heard` or the bot's
answer breaks these properties, and no test checks the logging rule.
