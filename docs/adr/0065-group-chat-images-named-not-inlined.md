# 0065. In a group chat, attached images are named rather than inlined

- Status: accepted
- Code: `apps/api/src/server.ts` (`groups.submit`, `withAttachedFiles(..., false)`)

## Context

In a bot's own chat, an attached image goes to the model inline when that model takes images (`seesImages`). A group
message goes to several members, and their models differ.

## Decision

A group message passes `false` for the image capability. Images are named, and small text files are inlined, for every
member.

## Consequences

Every member gets the same message, and a member whose model cannot read images does not fail. If the flag were set to
true, any group with a text-only member would break. Members that could see the images do not get them inline.
