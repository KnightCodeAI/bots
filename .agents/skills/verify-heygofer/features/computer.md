# Computer

Each bot has a computer the user can watch, and take control of to type or click on it themselves before handing it
back.

## Sub-features

- `computer-preview` shows the bot's screen in the Computer tab of the conversation details.
- `computer-open` opens the screen full size, watching.
- `computer-control` takes control of the screen, then returns it to the bot.
- `computer-sign-ins` lists the sites the bot's browser is signed in to, and signs it out of one.

## How to get to it (user POV)

- A bot's name in its chat header, then the "Computer" tab.
- The address `bots/reviewer/computer` (any bot's `/computer`).

## Driving it with drive.ts

Preconditions:

- Baseline from `README.md`.

- **Open.** `node .agents/skills/verify-heygofer/scripts/drive.ts goto bots/reviewer/computer`. `complementary "Conversation details"` has `tab "Computer"` selected,
  `region "Computer preview"` and `toolbar "Computer tools"` (Terminal, Files, Saved steps).
- **Full size.** `node .agents/skills/verify-heygofer/scripts/drive.ts click --role button --name "Open computer"`. `dialog "Reviewer's screen"` shows "Reviewer
  Watching" and `button "Take control"`.
- **Take control.** `node .agents/skills/verify-heygofer/scripts/drive.ts click --role button --name "Take control"`. The dialog shows "You're in control" and
  `button "Return to Reviewer"`, and `textbox "Type a password into the screen"` appears.
- **Proof.** `node .agents/skills/verify-heygofer/scripts/drive.ts screenshot .verify/evidence/computer/control.png` and
  `node .agents/skills/verify-heygofer/scripts/drive.ts snapshot --out .verify/evidence/computer/control.aria.txt`.
- **Return.** `node .agents/skills/verify-heygofer/scripts/drive.ts click --role button --name "Return to Reviewer"`. The dialog shows "Watching" again.
- **Signed-in sites.** On `bots/reviewer/computer`, `node .agents/skills/verify-heygofer/scripts/drive.ts click --role button --name "More computer actions" --exact`,
  then `node .agents/skills/verify-heygofer/scripts/drive.ts click --role menuitem --name "Signed-in sites"`. `dialog "Signed-in sites"` lists github.com ("You took
  over its screen"), discord.com ("It typed a password") and linear.app ("Signed in with a saved login"). `node .agents/skills/verify-heygofer/scripts/drive.ts click --role button --name "Sign out of linear.app" --exact` leaves github.com alone.

## Gotchas

- The screen is a fake page inside an `iframe`; its content is not in accessibility snapshots, so prove it with a
  screenshot.
