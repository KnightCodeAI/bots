# Skills

Skills are written procedures a bot follows: the user's own, those that come with apps, and ones to browse and add. A
user writes a skill with a name, when to use it and its steps.

## Sub-features

- `skills-list` lists Your skills, From apps and Browse, with a search and filters.
- `skills-new` writes a skill; Save is enabled once it has a name.
- `skills-add` adds a skill from Browse.

## How to get to it (user POV)

- "More" at the top of the sidebar, then "Skills".
- The address `skills`.

## Driving it with drive.ts

Preconditions:

- Baseline from `README.md`.

- **Open.** `node .agents/skills/verify-heygofer/scripts/drive.ts goto skills`. `dialog "Skills"` lists "inbox-triage" and "pr-review-checklist" under "Your skills".
- **New.** `node .agents/skills/verify-heygofer/scripts/drive.ts click --role button --name "New skill"`. `dialog "New skill"` shows `button "Save"` disabled.
- **Write.** `node .agents/skills/verify-heygofer/scripts/drive.ts fill --role textbox --name "Skill name" --value release-notes`,
  `node .agents/skills/verify-heygofer/scripts/drive.ts fill --role textbox --name "When to use it" --value "Write release notes from merged pull requests"` and
  `node .agents/skills/verify-heygofer/scripts/drive.ts fill --role textbox --name Steps --value "List the merged pull requests, group them by area, write one line each."`.
- **Save.** `node .agents/skills/verify-heygofer/scripts/drive.ts click --role button --name Save --exact`, then `node .agents/skills/verify-heygofer/scripts/drive.ts wait --role dialog --name "New skill" --gone`.
  "Your skills" lists `button "release-notes All bots Not used yet · Write release notes from merged pull requests"`.
- **Proof.** `node .agents/skills/verify-heygofer/scripts/drive.ts snapshot --out .verify/evidence/skills/saved.aria.txt` and
  `node .agents/skills/verify-heygofer/scripts/drive.ts screenshot .verify/evidence/skills/saved.png`.

## Gotchas

- A new skill is for all bots; choosing one bot is done in the skill's editor.
