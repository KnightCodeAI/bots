---
name: record-evidence
description: "Record a video of a journey in the Bots web app as PR evidence. Use when a change is visible to a user (a new screen, a flow, an animation, a fix you can see), when asked to record or film the app, or when filling a PR's Video section."
---

# Record evidence

A screenshot shows a state; a video shows the journey: what was clicked, what was typed, and what the app did in
between. Record when a reviewer would otherwise have to run the app to believe the change.

The recorder is part of the `verify-bots` driver, so read that skill first: the same `start`, the same commands, the
same `stop`. The first time, install its encoder: `bunx playwright install ffmpeg` in `apps/web`.

## Record

```sh
node .agents/skills/verify-bots/scripts/drive.ts start --path bots/analyst
node .agents/skills/verify-bots/scripts/drive.ts record start .verify/evidence/chat/journey.webm
node .agents/skills/verify-bots/scripts/drive.ts fill --role textbox --name Message --value "Summarize last week's signups"
node .agents/skills/verify-bots/scripts/drive.ts press Enter
node .agents/skills/verify-bots/scripts/drive.ts wait --role button --name Stop --exact --gone --timeout 30000
node .agents/skills/verify-bots/scripts/drive.ts record stop
node .agents/skills/verify-bots/scripts/drive.ts stop
```

While recording, the driver pauses around each action and types key by key, so a viewer can follow. `stop` also
ends a recording that is still running. Keep a video to one journey and under a minute; record two short ones
rather than one long one.

## Check it before you attach it

Look at the video, not only its file size: pull frames and read them.

```sh
ffmpeg -i .verify/evidence/chat/journey.webm -vf "fps=1,scale=480:-1,tile=4x2" -frames:v 1 .verify/evidence/chat/sheet.png
```

Every frame should show the app as a user sees it. Dark or blank frames mean the driver reached a browser it did not
start: `stop`, then `start` again (it refuses a port that is taken).

## Attach it

GitHub plays a `.webm` or `.mp4` dragged into the PR description, under `## Video`. An agent cannot upload there: give
the person the file's absolute path and ask them to drag it in. CI's `verify-driver` job records the chat journey on
every PR and uploads it with the run's artifacts.
