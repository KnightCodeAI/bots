---
name: verify-heygofer
description: "Drive the HeyGofer web app in a real browser, the way a user does, and capture evidence that a change works: chat, approvals, routines, creating bots. Use after any change to the web app, bots-ui or the protocol's fake backend, before calling it done or opening a PR, and when asked to verify, repro or test something in the app."
---

# Verify HeyGofer

Prove a change in the running web app, not by reading code or by the tests passing. The driver starts the app on the
in-memory fake backend and a headless Chromium, then takes one action per command, so you can look at the result of
each step before taking the next.

Run every command from the repository root with Node 22.18 or later (it runs TypeScript as is). Call the driver
with `node` directly, not through `bun run`: bun hands its output pipe to the app and browser that `start` leaves
running, and the command never returns.

The first time, install the browser: `bunx playwright install chromium` in `apps/web`. CI runs the chat journey with
the driver (`verify-driver` in `.github/workflows/ci.yml`).

## Launch

`node .agents/skills/verify-heygofer/scripts/drive.ts start` starts Vite on port 5191 with `VITE_FAKE=1`
(`apps/web`) and Chromium with CDP on 9333, waits until the app has rendered, and prints `Ready: ...`. Add `--path bots/reviewer` to open a page first. It refuses
to start when something already answers on the port: pick `--port` and `--cdp-port`, never drive an app you did not
start. The app log is `.verify/app.log`.

The fake backend is the seed world in `packages/protocol` (`defaultSeed`): the bots Reviewer, Inbox, Analyst,
Designer, Researcher, Chief of Staff and Social, and the groups All Hands, Operations and Launch. Each bot streams a
canned reply. Changes to the real API or worker are not covered here: run
`BOTS_BACKEND=real bun run e2e` in `apps/web` (it starts the API, worker and a fake model, see
`apps/web/e2e/global-setup.ts`; it needs Postgres as in `.github/workflows/ci.yml`).

## Doctor

`node .agents/skills/verify-heygofer/scripts/drive.ts doctor` prints whether the app and browser answer, and the page's
URL, and exits 1 if either is down. Run it first, and again after any command that failed or surprised you. If the page is in a state you did not expect
and doctor is green, `goto` the page again to reset it.

## Drive

Read the matching file in [`features/`](features/README.md) before driving a feature; it has the exact commands.
Target elements by their accessible role and name, as a user or screen reader sees them:

```sh
node .agents/skills/verify-heygofer/scripts/drive.ts goto bots/reviewer
node .agents/skills/verify-heygofer/scripts/drive.ts fill --role textbox --name Message --value "Review PR 12"
node .agents/skills/verify-heygofer/scripts/drive.ts press Enter
node .agents/skills/verify-heygofer/scripts/drive.ts click --role button --name Allow --exact
node .agents/skills/verify-heygofer/scripts/drive.ts wait --role button --name Stop --exact --gone --timeout 30000
node .agents/skills/verify-heygofer/scripts/drive.ts snapshot --within main
```

`click`, `fill` and `wait` take `--role <role> [--name <name>] [--exact]`, `--label <label>` or `--text <text>`, and
`--nth N` when several match. `snapshot` prints the accessibility tree: read it to find the next element's role and
name instead of guessing. Write app paths without a leading slash (`bots/reviewer`): Git Bash rewrites `/bots/...`
into a Windows path.

## Evidence

Save proof under `.verify/evidence/<feature>/` (ignored by git):

- What the user sees: `node .agents/skills/verify-heygofer/scripts/drive.ts screenshot .verify/evidence/chat/replied.png`
- What can be asserted:
  `node .agents/skills/verify-heygofer/scripts/drive.ts snapshot --within main --out .verify/evidence/chat/replied.aria.txt`

Capture the action and the resulting state, not only the final screen. Drive the user's path (the composer, the
button), never internal setters. A reviewer cannot open your `.verify/`: upload the screenshots and link them in
the PR's `Verification` section. For a change a user can see, also record the journey and upload the video: the
`record-evidence` skill (CI refuses a screen change without one).

## Cleanup

`node .agents/skills/verify-heygofer/scripts/drive.ts stop` kills the app and browser that `start` started, by process
id, and deletes the browser profile. Evidence under `.verify/evidence` stays. Stop after every run, including failed ones.
