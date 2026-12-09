# 0030. Bots stop in front of system, security and self apps on the owner's screen

- Status: accepted
- Code: `packages/adapters/src/bots/my-screen.ts` (`KEPT_OUT_APPS`, `VIEW_ONLY_APPS`, `keptOutApp`, `actScript`)

## Context

my_screen_act clicks and types on the owner's own computer. Some apps there would let a bot escalate: a terminal or
script host runs commands, system settings and security prompts change the machine, a password manager reveals
secrets, and the desktop app itself would let a bot approve its own requests. A browser signed in as the owner can
open any site as them.

## Decision

Before each step the script checks the app it would land in (the window under a click or scroll, the foreground app
for typing and keys) and stops in front of `KEPT_OUT_APPS` and any app the owner listed in Settings, read again before
each step. Browsers are `VIEW_ONLY_APPS`: a bot may look and scroll there, not click or type. Ctrl+Esc and
Ctrl+Shift+Esc are refused because they open Start and Task Manager.

## Consequences

A bot cannot drive the owner's machine into a command line, settings or its own approvals. Removing an entry, or
checking once per call instead of per step, reopens that path.
