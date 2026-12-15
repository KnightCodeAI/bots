# Board (parked)

Taken out on 2026-12-10 to keep HeyGofer small while the core features are made solid. The code is in git history:
restore from commit `5dbfc929` (the last `main` that had it).

## What it did

A ticket board for the account, with four columns: To do, Doing, Blocked and Done. The owner or a bot wrote a
ticket, and could hand it to a bot. Handing it over woke that bot with the ticket. The bot then moved the ticket
through the columns as it worked and wrote back a result. Tickets had a priority and a "waits on" list of other
tickets that had to be done first. A list of "dispatch" bots picked up ready tickets that nobody was on, each bot
when it was free.

## Where it lived

| Part | Path at `5dbfc929` |
| --- | --- |
| Tickets, columns, dispatch | `packages/core/src/board/board.ts` |
| The bot's `my_tickets` tool | `packages/core/src/board/tool.ts` |
| Tool wiring and wake on handover | `packages/adapters/src/bots/host-extensions.ts`, `packages/adapters/src/bots/host.ts` |
| API routes (`/api/board`) | `apps/api/src/routes/board.ts`, test `apps/api/test/board.test.ts` |
| Protocol (`Ticket`, routes, the `board` event) | `packages/protocol/src/entities/bots.ts`, `packages/protocol/src/routes/account-and-bots.ts` |
| Screen (More, then Board) | `packages/ui/src/features/board/` |
| Browser check | `.agents/skills/verify-heygofer/features/board.md` |

Tickets were stored in the account's document store under the `board` key, not in a table of their own. Accounts
that used the board still hold that document. Restoring the code brings their tickets back.

## Before bringing it back

- Decide how it fits with routines and the inbox. All three are lists of work for bots, and the owner should not
  have to know which one to use.
- Make a bot's progress on a ticket show up in its chat, not only on the board.
