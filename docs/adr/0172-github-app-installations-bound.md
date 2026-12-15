# 0172. A GitHub App installation is bound to the account that installed it

- Status: accepted
- Code: `packages/core/src/routines/github.ts` (`recordInstallation`, `githubDelivery`)

## Context

GitHub events reach HeyGofer through one GitHub App; a delivery names a GitHub user and an installation, not an account.

## Decision

An installation is bound to the account whose GitHub sign-in installed it (recorded in the system scope when created,
dropped when deleted), and its events reach only that account's routines.

## Consequences

Another account cannot route a repository's events to itself by naming it in a routine.
