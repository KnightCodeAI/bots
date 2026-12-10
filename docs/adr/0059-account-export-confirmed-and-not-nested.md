# 0059. An account export needs a passkey when the account has one, and leaves out earlier exports

- Status: accepted
- Code: `apps/api/src/routes/recipe.ts` (`exportAccount`, `EXPORT_CHALLENGE`, `hasPasskey`, `isAccountExport`)

## Context

An account export puts everything the account holds into one file. A stolen session would be enough to take it all.
Exports are also saved as the account's own files, which the next export would collect.

## Decision

- If the account has a passkey, the export must be confirmed with it, over a challenge issued for this export that
  expires after 5 minutes and can be used once.
- Files that are earlier account exports (no bot, `EXPORT_PREFIX` name, `.json`) are not included.

## Consequences

A session alone cannot export a passkey-protected account. Export size stays linear. Without the filter, each export
would contain every earlier export and grow geometrically.
