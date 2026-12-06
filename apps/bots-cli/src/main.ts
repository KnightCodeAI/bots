#!/usr/bin/env node
// The Bots command line on its own, outside the KnightCode CLI: `bots-cli <command> …` takes what `knightcode bots …`
// took. Run from source: node --experimental-strip-types apps/bots-cli/src/main.ts list
import { runBotsCommand } from "./bots-command.ts";

process.exitCode = await runBotsCommand(process.argv.slice(2));
