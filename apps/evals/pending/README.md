# Scenarios waiting to be adapted

Scenarios not yet running against HeyGofer. Each moves to `src/scenarios/` once it compiles against HeyGofer's harness and its
world and checks build in `test/scenarios.test.ts`. This folder is outside the typecheck on purpose.

Still to come, and what each needs:

- `catalog-reconnect` (here), and `catalog-alternative`, `catalog-connect`, `catalog-connect-mcp`: an app catalog in
  the fake integration provider (services the owner can connect, a connect link per account, reconnecting one
  account), and checks on HeyGofer's Connect cards from `use_app`.
- `background-calendar-isolation`, `background-calendar-isolation-holdout`: holding an app call while a preparation
  check runs, and the instructions each run was given (the trace keeps neither yet).
- `desktop-app-when-asked`, `desktop-app-without-connection`, `desktop-mail-draft-not-sent`,
  `desktop-prefers-connection`, `desktop-terminal-refused`, `desktop-textedit-list`: a fake of the owner's own screen
  and apps for `my_screen` and `my_screen_act` (the owner's computer in an attempt runs commands only).
