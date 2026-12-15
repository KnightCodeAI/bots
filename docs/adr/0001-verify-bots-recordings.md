# 0001. verify-heygofer records screenshots into VP9 WebM, with Chrome pinned to light appearance

- Status: accepted
- Code: `.agents/skills/verify-heygofer/scripts/drive.ts` (browser launch `Preferences`, `recorder`)

## Context

Verification recordings are attached to PRs and must play on GitHub and in browsers. The recorder runs in the
background between driver commands. Playwright forces light appearance only while a command runs.

## Decision

- Frames are taken as screenshots, not with Chrome's screencast. The screencast draws the app's translucent surfaces
  over black.
- Frames are encoded as VP9 in WebM, which every ffmpeg build that Playwright ships supports and which GitHub and
  browsers play.
- The profile's appearance preference is set to Light. Otherwise the page follows the machine between commands, and a
  recording on a dark machine switches to dark mode partway through.

## Consequences

Recordings look like the app and play everywhere. If any of these were switched to the obvious alternative
(screencast, H.264, no preference), recordings would show black surfaces, fail to encode, or flicker between themes.
