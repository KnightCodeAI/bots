# Approvals

When a bot wants to act for the user, such as sending an email, it shows an approval card in the chat. The user allows
or denies it once, and the card then shows what was decided.

## Sub-features

- `approval-card` shows the action and its Allow and Deny choices.
- `approval-allow` records the answer once and shows "Allowed".
- `approval-chat` keeps the chat usable while a card waits.

## How to get to it (user POV)

- Open a bot that has asked for something, shown by "Needs you" in the bot list; in the seed, Inbox.

## Driving it with drive.ts

Preconditions:

- Baseline from `README.md`.

- **Open.** `node .agents/skills/verify-heygofer/scripts/drive.ts goto bots/inbox`. The chat shows a draft to Dana Park and an approval card.
- **Chat while waiting.** `node .agents/skills/verify-heygofer/scripts/drive.ts fill --role textbox --name Message --value "keep going"`, then
  `node .agents/skills/verify-heygofer/scripts/drive.ts press Enter`. The bot answers and the card stays answerable.
- **Allow.** `node .agents/skills/verify-heygofer/scripts/drive.ts click --role button --name Allow --exact`. The card collapses to
  `button "Email Allowed · Send the reply to Dana Park"` inside `group "Approval: Send the reply to Dana Park"`.
- **Proof.** `node .agents/skills/verify-heygofer/scripts/drive.ts screenshot .verify/evidence/approvals/allowed.png` and
  `node .agents/skills/verify-heygofer/scripts/drive.ts snapshot --within main --out .verify/evidence/approvals/allowed.aria.txt`.

## Gotchas

- On the fake backend the answer ends at "Allowed"; nothing is sent. Sending is covered by the real backend's e2e.
- `--exact` matters: without it `Allow` also matches other buttons whose names contain the word.
