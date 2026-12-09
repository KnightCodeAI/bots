---
name: record-evidence
description: "Record a video of what a PR changed in the Bots web app, as PR evidence. Use when a change is visible to a user (a new screen, a flow, an animation, a fix you can see), when asked to record or film the app, or when filling a PR's Video section."
---

# Record evidence

A screenshot shows a state; a video shows the journey: what was clicked, what was typed, and what the app did in
between. Record when a reviewer would otherwise have to run the app to believe the change. Record only what the PR
changed: open on the page the change is on and stop when the new behaviour has shown. A tour of the app as it
already was is noise.

## Write the journey in the PR

Under `## Video` in the PR description, write the steps as `verify-bots` driver commands in a `journey` block:

```journey
goto bots/analyst
click --role button --name "Connect apps"
fill --role searchbox --value "git"
```

The steps are `goto`, `click`, `fill`, `press` and `wait`, with the driver's flags (see the `verify-bots` skill and
its `features/` map for the roles and names). A first `goto` opens the app on that page before recording starts.

The `pr-video` workflow (`.github/workflows/pr-video.yml`) records exactly these steps on the fake backend and
comments on the PR with a GIF of them that plays in place (kept on the `pr-videos` branch) and a link to the full
`.webm`. Editing the description records it again. A PR from a fork gets the video in the run, without the comment.
A PR that changes nothing the web app shows (`apps/web/src`, `packages/ui/src`, the fake backend) records nothing.

## See the same video before you push

Put the description in a file and run the same script CI runs:

```sh
node .agents/skills/record-evidence/scripts/journey.ts pr-body.md .verify/evidence/pr/journey.webm
```

The first time, install the encoder: `bunx playwright install ffmpeg` in `apps/web`. Then look at the video, not
only its file size:

```sh
ffmpeg -i .verify/evidence/pr/journey.webm -vf "fps=1.5,scale=480:-1,tile=4x2" -frames:v 1 .verify/evidence/pr/sheet.png
```

Every frame should show the change as a user sees it. Dark or blank frames mean the driver reached a browser it did
not start: `stop`, then run it again.

For a journey the block cannot express, record by hand with the driver: `drive.ts record start <file.webm>`, the
commands, then `drive.ts record stop`. Give the person the file's absolute path to drag into the PR.
