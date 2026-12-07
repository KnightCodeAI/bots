// `bun run evals <command>` from the repository root; `help` lists the commands. Evals call live models and cost money.
import { main } from './commands.ts';
import { parseArgs } from './options.ts';

try {
  await main(parseArgs(process.argv.slice(2)));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
// Everything is saved: a socket or timer left open must not keep the command running.
process.exit();
