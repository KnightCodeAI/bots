# Bots CLI

Bots from the command line, headless: send work to one of your bots and wait for its answer, list bots, read a chat.
It was the `knightcode bots` command of the KnightCode CLI; that command was removed from KnightCode when Bots moved
to this repository, and it lives here now.

    node --experimental-strip-types apps/bots-cli/src/main.ts --help

The key is still saved where the KnightCode CLI kept it (`~/.knightcode/bots.json`), so existing logins keep working.
The help text still says `knightcode bots`; rename it once the command's own name is chosen.
`reference/knightcode-cli-integration.patch` is how the command was wired into the KnightCode CLI.
