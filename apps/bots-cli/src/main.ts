#!/usr/bin/env node
// `knightcode-bots`: the Bots command line, on its own (it was `knightcode bots …` in the KnightCode CLI).
// Run from source: node --experimental-strip-types apps/bots-cli/src/main.ts list
import { runBotsCommand } from "./bots-command.ts";

process.exitCode = await runBotsCommand(process.argv.slice(2));
