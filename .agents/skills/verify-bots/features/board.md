# Board

The Board holds the account's tickets in four columns (To do, Doing, Blocked, Done). A user writes a ticket, can hand
it to a bot, and the bot moves it as it works.

## Sub-features

- `board-columns` shows the four columns with a count each.
- `board-new` adds a ticket with a title, details, an assignee, a priority and what it waits on.
- `board-hand-out` hands unassigned tickets to bots.

## How to get to it (user POV)

- "More" at the top of the sidebar, then "Board".
- The address `board`.

## Driving it with drive.ts

Preconditions:

- Baseline from `README.md`.

- **Open.** `node .agents/skills/verify-bots/scripts/drive.ts goto board`. `dialog "Board"` shows `heading "To do 0"`, "Doing 0", "Blocked 0" and "Done 0".
- **New ticket.** `node .agents/skills/verify-bots/scripts/drive.ts click --role button --name "New ticket"`, then
  `node .agents/skills/verify-bots/scripts/drive.ts fill --role textbox --name "Ticket title" --value "Write the launch post"`.
- **Assign.** `node .agents/skills/verify-bots/scripts/drive.ts click --role combobox --name "Hand it to"`, then `node .agents/skills/verify-bots/scripts/drive.ts click --role option --name Social`.
- **Add.** `node .agents/skills/verify-bots/scripts/drive.ts click --role button --name "Add ticket"`. `heading "To do 1"` shows, and its list has
  `button "T-1 Write the launch post Social"`.
- **Proof.** `node .agents/skills/verify-bots/scripts/drive.ts snapshot --out .verify/evidence/board/added.aria.txt` and
  `node .agents/skills/verify-bots/scripts/drive.ts screenshot .verify/evidence/board/added.png`.

## Gotchas

- The fake backend does not start work on a ticket: an assigned ticket stays in To do.
