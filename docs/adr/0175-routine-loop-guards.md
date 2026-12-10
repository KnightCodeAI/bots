# 0175. A routine never fires on its own app's posts

- Status: accepted
- Code: `packages/core/src/routines/slack-trigger.ts` (`slackEvent`), `packages/core/src/routines/github.ts` (`githubDelivery`)

## Context

Routines can fire on Slack messages and GitHub comments, and can reply in the same place.

## Decision

The Slack app's own posts (authorizations' user ids) and the GitHub App's own comments start nothing.

## Consequences

A routine on "any message" or "PR comment" cannot answer itself forever.
