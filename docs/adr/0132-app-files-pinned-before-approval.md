# 0132. App tool files are pinned before approval and checked again before upload

- Status: accepted
- Code: `packages/core/src/connectors/app-files.ts` (`fileSlotSchemas`, `pinFiles`, `uploadFiles`)

## Context

Some app tools take a file (a Drive upload, an email attachment). The provider's own parameter shape
(`{ name, mimetype, s3key }`) names an upload only the provider can issue, so the bot cannot fill it. And an action may
wait for the owner's approval; meanwhile the file behind an id can change.

## Decision

The bot is offered a library file slot (`{"file": "<id>"}`) instead of the provider's shape. When it calls the tool, each
file is pinned (name, type, size, SHA-256) before the approval gate, so the owner approves that exact file. When the
action runs, the file is read again, checked against the pin, uploaded, and the provider's reference replaces it. A file
that changed or went since it was pinned stops the action.

## Consequences

Re-reading costs one read per file. Pinning after approval, or uploading without the recheck, lets the owner approve
one file and the bot send another.
