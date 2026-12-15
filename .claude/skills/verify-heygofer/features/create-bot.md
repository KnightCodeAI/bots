# Create a bot

A user creates a new bot from scratch or from a template. The new bot appears in the bot list and opens on its first
conversation, where it introduces itself.

## Sub-features

- `create-open` opens the "Create new bot" dialog on "From scratch".
- `create-scratch` creates a bot from a name alone.
- `create-template` lists the templates on the "Templates" tab.

## How to get to it (user POV)

- The "New bot" button at the top of the sidebar.
- "Create your first bot" in the Get started list.
- The address `new`.

## Driving it with drive.ts

Preconditions:

- Baseline from `README.md`.

- **Open.** `node .agents/skills/verify-heygofer/scripts/drive.ts goto new`. `dialog "Create new bot"` shows, with `tab "From scratch"` selected and
  `button "Create bot"` disabled.
- **Name.** `node .agents/skills/verify-heygofer/scripts/drive.ts fill --role textbox --name "Bot name" --value "Release Notes"`.
- **Create.** `node .agents/skills/verify-heygofer/scripts/drive.ts click --role button --name "Create bot"`, then
  `node .agents/skills/verify-heygofer/scripts/drive.ts wait --role dialog --name "Create new bot" --gone`.
- **Listed.** `node .agents/skills/verify-heygofer/scripts/drive.ts wait --role link --name "Release Notes"`. The page heading is "Release Notes" and the bot
  says "Hi, I'm Release Notes. What would you like me to do?".
- **Templates.** `node .agents/skills/verify-heygofer/scripts/drive.ts goto new`, then
  `node .agents/skills/verify-heygofer/scripts/drive.ts click --role tab --name Templates`. The dialog lists the templates.
- **Proof.** `node .agents/skills/verify-heygofer/scripts/drive.ts screenshot .verify/evidence/create-bot/created.png`.

## Gotchas

- The new bot lives only until the next `goto`, which resets the fake backend. Prove anything about it by clicking,
  not by `goto`.
