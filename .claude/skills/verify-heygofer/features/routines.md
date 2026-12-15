# Routines

A user gives a bot a task that runs on its own on a schedule. A new routine asks only what to do and when; its name
is taken from what it does, and it then shows in the conversation details with its schedule.

## Sub-features

- `routine-new` opens the "New routine" sheet with "Every day" at 09:00.
- `routine-save` is enabled once "What to do" has text, and saves.
- `routine-listed` shows the routine and its schedule in the conversation details, with a pause switch.

## How to get to it (user POV)

- The routines section of a bot's conversation details.
- The address `bots/<bot>/routines/new`.

## Driving it with drive.ts

Preconditions:

- Baseline from `README.md`.

- **Open.** `node .agents/skills/verify-heygofer/scripts/drive.ts goto bots/reviewer/routines/new`. `dialog "New routine"` shows, with
  `combobox "When"` reading "Every day".
- **Fill.** `node .agents/skills/verify-heygofer/scripts/drive.ts fill --role textbox --name "What to do" --value "Check the release notes. Then post a summary."`.
- **Save.** `node .agents/skills/verify-heygofer/scripts/drive.ts click --role button --name "Save routine"`, then
  `node .agents/skills/verify-heygofer/scripts/drive.ts wait --role button --name "Save routine" --gone`.
- **Listed.** `node .agents/skills/verify-heygofer/scripts/drive.ts wait --role complementary --name "Conversation details"`. It has a button
  "Open the Check the release notes conversation, Every day at 9:00 AM" and `switch "Pause Check the release notes"`.
- **Proof.** `node .agents/skills/verify-heygofer/scripts/drive.ts snapshot --within "aside, [role=complementary]" --out .verify/evidence/routines/saved.aria.txt`
  and `node .agents/skills/verify-heygofer/scripts/drive.ts screenshot .verify/evidence/routines/saved.png`.

## Gotchas

- The sheet is a modal dialog: while it is open the page has no `main` landmark, so snapshot the whole page.
- "Save routine" stays disabled until "What to do" has text; a disabled click times out rather than failing fast.
