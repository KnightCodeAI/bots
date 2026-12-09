# Onboarding

A new user's home screen is a Get started list of the steps that let bots work on their own: connect AI providers,
create a bot, connect an app, choose approvals, link a chat app. Each step opens the screen that does it, and the user
can skip the list.

## Sub-features

- `onboarding-list` shows the steps still to do and how many are left.
- `onboarding-step` opens the screen for a step.
- `onboarding-skip` hides the list and goes to the chat.

## How to get to it (user POV)

- The home screen, while steps are left and the list was not skipped.
- The home address with `?onboarding=1`, which shows the list even after a skip.

## Driving it with drive.ts

Preconditions:

- Baseline from `README.md`.

- **Open.** `node .agents/skills/verify-bots/scripts/drive.ts goto "?onboarding=1"`. `heading "Get started"` shows "5 steps left" and `list "Get started"` with five
  steps, from "Connect your AI providers" to "Link a chat app".
- **Proof.** `node .agents/skills/verify-bots/scripts/drive.ts snapshot --within main --out .verify/evidence/onboarding/list.aria.txt` and
  `node .agents/skills/verify-bots/scripts/drive.ts screenshot .verify/evidence/onboarding/list.png`.
- **A step.** `node .agents/skills/verify-bots/scripts/drive.ts click --role button --name "Choose when bots ask for approval Ask, Auto-Review or Never ask."`.
  `dialog "Settings"` opens on `region "Approvals"` with `switch "Auto-Review"`.
- **Skip.** `node .agents/skills/verify-bots/scripts/drive.ts goto "?onboarding=1"`, then `node .agents/skills/verify-bots/scripts/drive.ts click --role button --name "Skip for now"`. The Reviewer chat opens.

## Gotchas

- Skipping is remembered in the browser, so the plain home address then opens a chat; use `?onboarding=1`.
- A step done in a session stays in the list until the page loads again, and loading again resets the fake backend;
  so a journey cannot show a step leaving the list. The fake marks each step done as the server does.
