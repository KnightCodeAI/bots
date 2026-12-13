# 0030. Bots stop in front of system, security and self apps on the owner's screen

- Status: accepted
- Code: `apps/desktop/src/main/screen/kept-out.ts` (`KEPT_OUT_APPS`, `VIEW_ONLY_APPS`, `stopFor`),
  `apps/desktop/src/main/screen/screen.ts` (`planSteps`, `handleScreen`)

## Context

my_screen_act clicks and types on the owner's own computer (Windows, macOS, or Linux under X11). Some apps there would
let a bot escalate: a terminal or script host runs commands, system settings and security prompts change the machine,
a password manager reveals secrets, and the desktop app itself would let a bot approve its own requests. A browser
signed in as the owner can open any site as them.

## Decision

The desktop app, not the server, runs the steps: the server sends a `screen` request over the desktop link with the
steps and the owner's own list, read again for every call. Before each step the app asks the system which app the
step would land in (the window under a click or scroll, the foreground app for typing and keys) and stops in front of
`KEPT_OUT_APPS` and the owner's list. Each system gives one or more names for an app (a Windows process name; a Mac
app's name and executable; a Linux program name and window class), and any name that matches stops the step.
Browsers and code editors are `VIEW_ONLY_APPS`: a bot may look and scroll there, not click or type. Shortcuts that
open the system's own tools are refused: Ctrl+Esc and Ctrl+Shift+Esc on Windows; Spotlight, Force Quit, lock and log
out on a Mac; Alt+F2, Ctrl+Alt+T and the console switches on Linux. The controls of a window in front that is kept
out are not read.

## Consequences

A bot cannot drive the owner's machine into a command line, settings or its own approvals. Removing an entry, or
checking once per call instead of per step, reopens that path. A new terminal or settings app on any system needs
its name added to the list.
