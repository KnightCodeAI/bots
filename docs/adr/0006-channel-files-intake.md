# 0006. Chat-app files are fetched only for an answering bot, voice notes are transcribed with the owner's key, audio files are only kept

- Status: accepted
- Code: `packages/adapters/src/bots/channel-files.ts` (`receiveChannelFiles`), `packages/adapters/src/bots/channels.ts`
  (`channelToBot`)

## Context

A chat-app message can carry voice notes, pictures and documents. Fetching and transcribing cost money and move other
people's data into the owner's storage.

## Decision

- Nothing is fetched from the chat app before the message reached a bot that answers: `channelToBot` handles commands,
  approvals, a paused bot and a reached cap first, and only then calls `receiveChannelFiles`.
- Files are kept in the bot's library as attachments, the same as files attached in the app.
- Each voice note is transcribed with the owner's own AI key, so the bot reads what was said. An audio file sent as a
  file is only kept: transcribing a long recording is the owner's call, through the bot's meetings tool.

## Consequences

A paused or capped bot never downloads or stores a message's files, and transcription spend stays bounded to voice
notes. Moving the fetch earlier in `channelToBot`, or transcribing every audio file, would store data for bots that do
not answer and spend the owner's key on recordings they did not ask about.
