# Inbox

The Inbox gathers what waits on the user from every bot (approvals, questions, failures, prepared work) and the
user's tasks. Opening an item goes to the conversation it came from.

## Sub-features

- `inbox-items` lists waiting items by bot, with Waiting, Unread and Done views.
- `inbox-open` opens an item's conversation at that item.
- `inbox-tasks` adds tasks and checks them off.

## How to get to it (user POV)

- "More" at the top of the sidebar, then "Inbox".
- The address `inbox`.

## Driving it with drive.ts

Preconditions:

- Baseline from `README.md`.

- **Open.** `node .agents/skills/verify-heygofer/scripts/drive.ts goto inbox`. `heading "Inbox"` shows regions for Reviewer, Inbox, Social and Chief of Staff, and
  `region "Tasks"`.
- **Add a task.** `node .agents/skills/verify-heygofer/scripts/drive.ts fill --role textbox --name "Add a task" --value "Book the launch venue"`, then
  `node .agents/skills/verify-heygofer/scripts/drive.ts click --role button --name Add --exact`. `checkbox "Book the launch venue · You"` appears.
- **Check one off.** `node .agents/skills/verify-heygofer/scripts/drive.ts click --role checkbox --name "Renew the domain · You"`. It shows checked.
- **Proof.** `node .agents/skills/verify-heygofer/scripts/drive.ts snapshot --within main --out .verify/evidence/inbox/tasks.aria.txt` and
  `node .agents/skills/verify-heygofer/scripts/drive.ts screenshot .verify/evidence/inbox/tasks.png`.
- **Open an item.** `node .agents/skills/verify-heygofer/scripts/drive.ts click --role button --name "Unread Send the reply to Dana Park Approval · Sun, Nov 1 9:22 PM"`.
  The Inbox bot's chat opens (`heading "Inbox"`) with the draft to Dana Park.

## Gotchas

- Item names carry their kind and time ("Approval · Sun, Nov 1 9:22 PM"); read a snapshot for the exact name before
  clicking.
