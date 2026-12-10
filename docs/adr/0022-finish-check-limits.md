# 0022. The finish check sends a bot on only for the owner's own, clean, progressing runs

- Status: accepted
- Code: `packages/adapters/src/bots/finish-check.ts` (`checkFinished`, `ownerRequest`)

## Context

When a run ends with an answer, the bot's model looks again and, if work is left, sends the bot on with a note. This
keeps the bot working without the owner, so it is both a prompt-injection target and a loop risk.

## Decision

The check runs only when all hold:

- the request is the owner's own (not a routine's run, another bot's message or a room's);
- the run ended by itself (`stopReason === "stop"`, not stopped or failed);
- the bot read no other people's text in the run (`OTHERS_KEY`).

And it stops when a run it sent on made only steps it had already made for this request: sending it on again would
repeat them.

## Consequences

Outside text cannot keep a bot going, and a bot that is not progressing is not resent forever. Dropping the
no-new-steps guard lets a stuck bot loop until its send-on count runs out; dropping the outside check lets an email
extend a run the owner never asked to continue.
