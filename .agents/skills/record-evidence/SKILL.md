---
name: record-evidence
description: "Record a video of what a change does in the HeyGofer web app, for the PR's Video section. Use when a change is visible to a user (a new screen, a flow, an animation, a fix you can see), when asked to record or film the app, or when filling a PR's Video section."
---

# Record evidence

A screenshot shows a state; a video shows the journey: what was clicked, what was typed, and what the app did in
between. Record when a reviewer would otherwise have to run the app to believe the change. Record only what changed:
open on the page the change is on and stop when the new behaviour has shown. A tour of the app as it already was is
noise.

The recorder is part of the `verify-heygofer` driver, so read that skill first: the same `start`, the same commands, the
same `stop`. The first time, install its encoder: `bunx playwright install ffmpeg` in `apps/web`.

## Record

```sh
node .agents/skills/verify-heygofer/scripts/drive.ts start --path bots/analyst
node .agents/skills/verify-heygofer/scripts/drive.ts record start .verify/evidence/pr/journey.webm
node .agents/skills/verify-heygofer/scripts/drive.ts click --role button --name "Connect apps"
node .agents/skills/verify-heygofer/scripts/drive.ts fill --role searchbox --value "git"
node .agents/skills/verify-heygofer/scripts/drive.ts record stop
node .agents/skills/verify-heygofer/scripts/drive.ts stop
```

Start on the changed page (`start --path`), so the video does not open on the home screen. While recording, the
driver pauses around each action and types key by key, so a viewer can follow. `stop` also ends a recording that is
still running. Keep a video to one journey and under a minute; record two short ones rather than one long one.

## Check it before you hand it over

Look at the video, not only its file size: pull frames and read them.

```sh
ffmpeg -i .verify/evidence/pr/journey.webm -vf "fps=1.5,scale=480:-1,tile=4x2" -frames:v 1 .verify/evidence/pr/sheet.png
```

Every frame should show the change as a user sees it. Dark or blank frames mean the driver reached a browser it did
not start: `stop`, then record again.

## Upload it, every time

A PR that changes the screens (`packages/ui/src`, `apps/web/src`, the desktop renderer) fails CI until its `## Video`
section links an uploaded recording (`scripts/checks/pr-description.ts`). A path on your machine does not count: the
reviewer cannot open it.

Upload the video so it plays in the PR. GitHub draws a player only for its own attachments
(`https://github.com/user-attachments/assets/<id>`); a release download link is a file the reviewer has to download.
In a browser signed in to GitHub, open the PR (or any PR of the repository), click "Paste, drop, or click to add
files" under the comment box and give it the file (an `.mp4` encodes smallest:
`ffmpeg -i journey.webm -vf format=yuv420p -c:v libx264 -crf 26 -movflags +faststart journey.mp4`). GitHub writes the
attachment URL into the box. Copy it, clear the box without posting, and put the URL alone on a line under
`## Video`.

Without such a browser, and for screenshots the Verification section cites, upload with the script:

```sh
node .agents/skills/record-evidence/scripts/upload.ts .verify/evidence/pr/journey.webm .verify/evidence/pr/done.png
```

It puts each file on the repository's `evidence` pre-release, named after the branch, and prints a Markdown link per
file. An image link shows in place; a video link is only a download.
