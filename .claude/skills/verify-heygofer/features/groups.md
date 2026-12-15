# Groups

A group chat holds several bots and the user. A message to the group is answered by the bot whose turn it is, and the
group's details list its members.

## Sub-features

- `groups-chat` sends a message to the group; a member bot replies in the same thread.
- `groups-members` lists the group's bots.

## How to get to it (user POV)

- A group (All Hands, Operations or Launch) in the sidebar's list.
- The address `groups/launch`.

## Driving it with drive.ts

Preconditions:

- Baseline from `README.md`.

- **Open.** `node .agents/skills/verify-heygofer/scripts/drive.ts goto groups/launch`. The header shows `button "View group details"` and the composer is
  `textbox "Message"` with the placeholder "Message Launch".
- **Send.** `node .agents/skills/verify-heygofer/scripts/drive.ts fill --role textbox --name Message --value "Who is writing the launch post?"`, then
  `node .agents/skills/verify-heygofer/scripts/drive.ts press Enter`. An `article` from "You" with the message appears.
- **Reply.** `node .agents/skills/verify-heygofer/scripts/drive.ts wait --role button --name Stop --exact --gone --timeout 60000`. A new `article` from "Chief of
  Staff" follows the message.
- **Proof.** `node .agents/skills/verify-heygofer/scripts/drive.ts snapshot --within main --out .verify/evidence/groups/replied.aria.txt` and
  `node .agents/skills/verify-heygofer/scripts/drive.ts screenshot .verify/evidence/groups/replied.png`.
- **Members.** `node .agents/skills/verify-heygofer/scripts/drive.ts click --role button --name "View group details"`. The details list Reviewer, Social and Chief of
  Staff.

## Gotchas

- Which member answers depends on the group's turn order; check that a member replied, not which one.
