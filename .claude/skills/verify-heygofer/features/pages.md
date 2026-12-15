# Pages

Bots write pages: a code page drawn in a sandboxed frame, or an older page of blocks (text, tables, charts). The Pages
screen lists them; a page opens full screen, or over the chat in the page stage from a bot's library or a page card.

## Sub-features

- `pages-list` lists the pages, pinned first, with a search.
- `pages-view` shows a page full screen with its versions, export and pin.
- `pages-stage` shows a page over the chat, from the bot's library.

## How to get to it (user POV)

- "More" at the top of the sidebar, then "Pages".
- A bot's library (its name in the chat header, then the "Advanced" tab lists its files and pages).
- The addresses `pages` and `pages/weekly`.

## Driving it with drive.ts

Preconditions:

- Baseline from `README.md`.

- **List.** `node .agents/skills/verify-heygofer/scripts/drive.ts goto pages`. `heading "Pages"` shows links "Weekly report" (pinned) and "Roadmap".
- **Open.** `node .agents/skills/verify-heygofer/scripts/drive.ts click --role link --name "Weekly report"`. `heading "Weekly report"` shows with "Version history",
  "Export", a chart "Pull requests reviewed" and a table with rows for Reviewer and Inbox.
- **Proof.** `node .agents/skills/verify-heygofer/scripts/drive.ts snapshot --within main --out .verify/evidence/pages/view.aria.txt` and
  `node .agents/skills/verify-heygofer/scripts/drive.ts screenshot .verify/evidence/pages/view.png`.
- **Stage.** `node .agents/skills/verify-heygofer/scripts/drive.ts goto bots/reviewer/library`, then `node .agents/skills/verify-heygofer/scripts/drive.ts click --role button --name Roadmap --exact`. `dialog "Roadmap"`
  covers the chat with "Launch checklist for Thursday." and a table with "Merge PR 11".
- **Proof.** `node .agents/skills/verify-heygofer/scripts/drive.ts snapshot --within main --out .verify/evidence/pages/stage.aria.txt` and
  `node .agents/skills/verify-heygofer/scripts/drive.ts screenshot .verify/evidence/pages/stage.png`. `node .agents/skills/verify-heygofer/scripts/drive.ts click --role button --name "Back to chat"` closes it.

## Gotchas

- The seeded pages are both block pages; a code page's frame content is not in accessibility snapshots.
