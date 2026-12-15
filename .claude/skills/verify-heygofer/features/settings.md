# Settings

Settings is one dialog of sections (General, Computer, Approvals, Vault, Usage & billing, Chat apps, Voice, AI
providers and more). A change takes effect at once, with no save button.

## Sub-features

- `settings-sections` moves between sections from the section list.
- `settings-general` sets the talking style, quick updates, message colour, theme and time zone.
- `settings-approvals` turns Auto-Review on or off and edits the account's rules.

## How to get to it (user POV)

- The account menu (the initial at the foot of the sidebar), then "Settings".
- The address `settings`, or `settings/approvals` for one section.

## Driving it with drive.ts

Preconditions:

- Baseline from `README.md`.

- **Open.** `node .agents/skills/verify-heygofer/scripts/drive.ts goto settings`. `dialog "Settings"` shows `navigation "Settings sections"` and `region "General"`
  with `combobox "Theme"` on "System" and `switch "Quick updates while working"` on.
- **Theme.** `node .agents/skills/verify-heygofer/scripts/drive.ts click --role combobox --name Theme`, then `node .agents/skills/verify-heygofer/scripts/drive.ts click --role option --name Dark`. The app turns dark and
  the combobox reads "Dark".
- **Quick updates.** `node .agents/skills/verify-heygofer/scripts/drive.ts click --role switch --name "Quick updates while working"`. The switch is off.
- **Proof.** `node .agents/skills/verify-heygofer/scripts/drive.ts screenshot .verify/evidence/settings/dark.png` and
  `node .agents/skills/verify-heygofer/scripts/drive.ts snapshot --out .verify/evidence/settings/general.aria.txt`.
- **Another section.** `node .agents/skills/verify-heygofer/scripts/drive.ts click --role button --name Approvals --exact`. `region "Approvals"` shows
  `switch "Auto-Review"`.
- **Restore.** `node .agents/skills/verify-heygofer/scripts/drive.ts click --role button --name General --exact`, `node .agents/skills/verify-heygofer/scripts/drive.ts click --role combobox --name Theme`, then
  `node .agents/skills/verify-heygofer/scripts/drive.ts click --role option --name System`.

## Gotchas

- The theme is kept in the browser, not the fake backend: a `goto` does not undo it. Set it back to System.
