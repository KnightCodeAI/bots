# knightcode-bots

Bots from the command line, headless: send work to one of your bots and wait for its answer, list bots, read a chat.
It was the `knightcode bots` command of the KnightCode CLI (never released there); it lives here as its own command,
`knightcode-bots`, the name the app's Settings, API & agents page and the help pages show.

    node --experimental-strip-types apps/bots-cli/src/main.ts --help

The key is saved in `~/.knightcode/bots.json` (or comes from `KNIGHTCODE_BOTS_KEY`, the address from
`KNIGHTCODE_BOTS_URL`). It is not published yet: the package is private, run from source.
How the command was wired into the KnightCode CLI is in the history: `git log --diff-filter=D -- apps/bots-cli/reference`.
