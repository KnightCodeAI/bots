# 0031. Outside-text marks are shared by both lanes, cleared only when both are idle, and set by everything the bot reads

- Status: accepted
- Code: `packages/adapters/src/bots/actions.ts` (`RUN_KEY`, `OTHERS_KEY`, `markFromOthers`, `ownerSpoke`),
  `packages/adapters/src/bots/alongside.ts` (`laneBusy`), `packages/adapters/src/bots/routines.ts`,
  `packages/adapters/src/bots/bot-computer.ts` (browser `request` hook), `packages/adapters/src/bots/channels.ts`
  (`channelToBot`)

## Context

A bot acting on text someone other than its owner wrote (mail, a chat-app message, a web page) can be steered by that
text. The gate makes such runs ask the owner before outward actions. A bot has two lanes: its chat's run and one
routine running beside it in its own conversation. Example: a routine reads a phishing mail while the owner chats; if
the chat's run cleared the mark when the owner spoke, the routine's next `send_email` would go out unasked.

## Decision

- `RUN_KEY` is marked whenever outside text enters a run: other people's messages, files and mail, and every browser
  result except `location`, `dialog` and `fill` (a page's words and a dialog's words are the page's). `OTHERS_KEY` is
  marked only for text other people sent, not pages the bot read itself; the computer asks the owner before more use
  only after `OTHERS_KEY`.
- The marks are shared by both lanes and are cleared (with `COMPUTER_ALLOWED_KEY`) only when neither lane works, so a
  new idle-start run starts clean and an earlier run's marks or the owner's yes to the computer do not carry over.
- The routine grant a run acts within is the bot's (`runGrant`); while the owner's own message is in progress beside a
  routine, neither lane gets a grant, so an outside-marked action asks.
- Someone else's attached files are named, never opened for the model, and their names go inside the same fence as
  their words, since a file name is their text too.

## Consequences

The second lane never widens what an action is allowed to do. The cost is more cards: outside text read in one lane
makes the other ask too. Clearing marks on owner input while a lane works, dropping a browser action from the marking
list, or printing an outside file name outside the fence each reopens prompt injection, and no type catches it.
