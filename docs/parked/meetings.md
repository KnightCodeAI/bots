# Meeting note-taker (parked)

Taken out on 2026-12-10 to keep HeyGofer small while the core features are made solid. The code is in git history:
restore from commit `5dbfc929` (the last `main` that had it).

Recordings stay. A bot still transcribes an audio or video file the owner sends, with the `transcribe_file` tool
(`packages/core/src/files/output-tools.ts`). Only joining live calls is parked.

## What it did

A bot joined a Google Meet, Zoom, Microsoft Teams or Webex call as a note-taker, now or at a time the owner gave.
Joining asked the owner first. In the call, the note-taker was named after the bot and said in the chat that it was
an AI taking notes. When the call ended, the transcript was saved to the bot's files and the bot wrote the notes.
It then offered follow-ups (a recap email, calendar holds) and did none of them until the owner said so. What people
said in the call counted as outside text. The bot could also leave a call when asked.

Calls were joined through Recall.ai (`RECALL_API_KEY`, `RECALL_API_URL`, `RECALL_WEBHOOK_SECRET`). Those keys were
never set on staging or production, so joining was never checked against a real call.

## Where it lived

| Part | Path at `5dbfc929` |
| --- | --- |
| Meeting records and the notes prompt | `packages/core/src/meetings/meetings.ts` |
| The bot's `meetings` tool (join, leave, list, transcribe) | `packages/core/src/meetings/tool.ts` |
| The `meeting.join` approval and the status webhook handler | `packages/adapters/src/meetings/index.ts` |
| Recall.ai client | `packages/adapters/src/providers/meetings/recall/index.ts` |
| Webhook route `/hooks/meetings` | `apps/api/src/app.ts`, wired in `apps/api/src/server.ts` |
| Test | `apps/api/test/meetings.test.ts` |
| Help page | `docs/help/meetings.md` |
| Decisions | `docs/adr/0028-meeting-join-records-before-sending.md`, `docs/adr/0153-meetings-outward-and-outside-text.md` |

The `meetings` table (migration `0040_meetings`) is still in the database, and deleting an account still clears it.

## Before bringing it back

- Set up Recall.ai on staging and join a real call end to end before shipping it to anyone.
- Decide the cost model: a joined call is billed per minute by the provider.
