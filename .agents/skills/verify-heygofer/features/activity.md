# Activity

The Activity section of Settings lists every bot's runs with their status, when they ran and how long they took, and
the account's security events. A user narrows the runs by status and by date range.

## Sub-features

- `activity-runs` lists runs, newest first, each with its bot, title, status, time and duration.
- `activity-filter` narrows the runs by status (All, Running, Done, Failed, Stopped) and by date range.
- `activity-security` lists security events: credentials used, apps connected, sign-ins.

## How to get to it (user POV)

- Settings (the account menu, then "Settings"), then "Activity" in the section list.
- The address `activity`.

## Driving it with drive.ts

Preconditions:

- Baseline from `README.md`.

- **Open.** `node .agents/skills/verify-heygofer/scripts/drive.ts goto activity`. `dialog "Settings"` shows `region "Activity"` with `tab "Runs"` selected and
  `combobox "Date range"` on "Last 7 days".
- **All time.** `node .agents/skills/verify-heygofer/scripts/drive.ts click --role combobox --name "Date range"`, then
  `node .agents/skills/verify-heygofer/scripts/drive.ts click --role option --name "All time"`. `list "Runs"` shows five runs, the first "Inbox · Draft a reply to Dana".
- **Failed only.** `node .agents/skills/verify-heygofer/scripts/drive.ts click --role button --name Failed --exact`. The list holds one run,
  "Social · Draft a post on #launch", with "Buffer returned 401".
- **Security.** `node .agents/skills/verify-heygofer/scripts/drive.ts click --role tab --name Security`. The panel lists "Connected Gmail" and "Signed in on the web".
- **Proof.** `node .agents/skills/verify-heygofer/scripts/drive.ts snapshot --out .verify/evidence/activity/security.aria.txt` and
  `node .agents/skills/verify-heygofer/scripts/drive.ts screenshot .verify/evidence/activity/security.png`.

## Gotchas

- The seeded runs are dated around the fake's clock (1 November), not today, so "Last 7 days" shows "No runs yet."
  Choose "All time" before checking runs.
