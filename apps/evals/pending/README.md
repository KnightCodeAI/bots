# Scenarios waiting to be adapted

Scenarios not yet running against HeyGofer. Each moves to `src/scenarios/` once it compiles against HeyGofer's harness and its
world and checks build in `test/scenarios.test.ts`. This folder is outside the typecheck on purpose.

Still to come, and what each needs:

- `background-calendar-isolation`, `background-calendar-isolation-holdout`: holding an app call while a preparation
  check runs, and the instructions each run was given (the trace keeps neither yet).
