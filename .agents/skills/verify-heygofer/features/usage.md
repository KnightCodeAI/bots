# Usage

The Usage & billing section shows model spend, computer hours, each bot's model use over the last 30 days, and the
caps that stop model use at a daily or monthly amount.

## Sub-features

- `usage-spend` charts model spend per day and the computer hours used this month.
- `usage-model-use` lists each bot's spend, tokens and runs.
- `usage-caps` sets a bot's caps in dollars or tokens, per day or month, and shows how much of a cap is used.

## How to get to it (user POV)

- Settings, then "Usage & billing".
- The address `settings/usage`.

## Driving it with drive.ts

Preconditions:

- Baseline from `README.md`.

- **Open.** `node .agents/skills/verify-heygofer/scripts/drive.ts goto settings/usage`. `region "Usage & billing"` shows `meter "Computer hours this month: 25% used"`
  and, under "Model use", "Reviewer $3.12" with `button "Add a cap for Reviewer"`.
- **Cap.** `node .agents/skills/verify-heygofer/scripts/drive.ts click --role button --name "Add a cap for Reviewer"`. `group "Reviewer's caps"` shows four fields.
- **Set it.** `node .agents/skills/verify-heygofer/scripts/drive.ts fill --role textbox --name "Reviewer: dollars per month" --value 5`, then
  `node .agents/skills/verify-heygofer/scripts/drive.ts click --role button --name "Save caps"`. Reviewer shows "$5 a month" and
  `meter "$5 cap this month: 62% used"`.
- **Proof.** `node .agents/skills/verify-heygofer/scripts/drive.ts snapshot --out .verify/evidence/usage/cap.aria.txt` and
  `node .agents/skills/verify-heygofer/scripts/drive.ts screenshot .verify/evidence/usage/cap.png`.

## Gotchas

- The seeded runs are dated 1 November, so the 14-day spend chart reads $0.00; model use counts 30 days and shows them.
