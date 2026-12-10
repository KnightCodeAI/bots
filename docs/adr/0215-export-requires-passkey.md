# 0215. An account export asks for the owner's passkey first

- Status: accepted
- Code: `packages/ui/src/features/settings/Account.tsx` (`exportChallenge`)

## Context

An export puts everything the account holds (bots, notes, skills, chats, files, pages) into one file. A stolen
session could otherwise take it all in one request.

## Decision

An account that has a passkey signs a server challenge before the export is made.

## Consequences

A hijacked session cannot exfiltrate the account without the owner's device. Accounts without a passkey export on
the session alone; removing the challenge would make export the easiest exfiltration path.
