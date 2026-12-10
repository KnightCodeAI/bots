#!/usr/bin/env node
import { runBotsCommand } from "./bots-command.ts";

process.exitCode = await runBotsCommand(process.argv.slice(2));
