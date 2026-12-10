# Bots web app feature map

The maintained source for verifying what a user of the Bots web app can do. Read this index, then the matching
feature file, then drive it with `node .agents/skills/verify-bots/scripts/drive.ts` (see `../SKILL.md`).

## Baseline

- `node .agents/skills/verify-bots/scripts/drive.ts start` has run and
  `node .agents/skills/verify-bots/scripts/drive.ts doctor` is green.
- The app is on the fake backend with the default seed: bots Reviewer, Inbox, Analyst, Designer, Researcher,
  Chief of Staff and Social; groups All Hands, Operations and Launch.
- `goto` reloads the page, and a reload resets the fake backend to the seed. Within one journey, move between pages
  by clicking links, or the journey's earlier steps are lost.

## Proof

- UI proof is a screenshot and an accessibility snapshot of the resulting state, under `.verify/evidence/<feature>/`.
- Record which entry point each proof used. A feature proved through one entry point is not proved for the others.
- A journey that cannot finish reports the step and the reason; never weaken the journey to make it pass.

## Feature file contract

An H1 and one paragraph on the user-visible behaviour, then four H2s in order: `Sub-features`,
`How to get to it (user POV)`, `Driving it with drive.ts` (starting with
`Preconditions:`), and `Gotchas`. No implementation details: user paths, accessible names, commands and observable results only.

## Features

- [Chat](chat.md): send a message to a bot and get its streamed reply.
- [Approvals](approvals.md): allow or deny an action a bot asks to take.
- [Routines](routines.md): give a bot a task that runs on a schedule.
- [Create a bot](create-bot.md): a new bot from scratch.
- [Activity](activity.md): every bot's runs and the account's security events.
- [Board](board.md): tickets in columns, handed to bots.
- [Computer](computer.md): watch a bot's computer and take control of it.
- [Connectors](connectors.md): connect an app with a usage note and permissions.
- [Groups](groups.md): a chat with several bots.
- [Inbox](inbox.md): what waits on the user, and their tasks.
- [Onboarding](onboarding.md): the Get started list.
- [Pages](pages.md): pages bots write, full screen and over the chat.
- [Settings](settings.md): the settings dialog's sections.
- [Skills](skills.md): procedures bots follow.
- [Usage](usage.md): model use, computer hours and caps.

## UI feature folders

Every folder under `packages/ui/src/features` has a line here linking the feature files that cover it.
`bun run check:verification-docs` fails when a folder has none, so a new feature folder comes with its journey.

- `chat`: [chat.md](chat.md), [approvals.md](approvals.md)
- `bot`: [create-bot.md](create-bot.md)
- `routines`: [routines.md](routines.md)
- `activity`: [activity.md](activity.md)
- `board`: [board.md](board.md)
- `computer`: [computer.md](computer.md)
- `connectors`: [connectors.md](connectors.md)
- `groups`: [groups.md](groups.md)
- `inbox`: [inbox.md](inbox.md)
- `onboarding`: [onboarding.md](onboarding.md)
- `pages`: [pages.md](pages.md)
- `settings`: [settings.md](settings.md)
- `skills`: [skills.md](skills.md)
- `usage`: [usage.md](usage.md)
