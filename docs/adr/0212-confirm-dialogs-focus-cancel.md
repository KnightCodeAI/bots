# 0212. Confirm dialogs open with focus on Cancel

- Status: accepted
- Code: `packages/ui/src/primitives/Confirm.tsx` (`onOpenAutoFocus`)

## Context

Confirm guards actions that cannot be taken back (delete, disconnect). People often press Enter by habit as a dialog
appears, and the default focus would be the first control or the dialog.

## Decision

Cancel takes focus when the dialog opens, so a reflexive Enter cancels. While the action runs the dialog stays open,
so closing never looks like a cancel that did not happen.

## Consequences

Destructive actions need a deliberate press. Moving focus to the action button would make an accidental Enter
delete data.
