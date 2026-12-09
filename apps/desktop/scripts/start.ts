// Starts the built app with Electron: `--fake` runs it on the in-memory backend (no sign-in, no network), `--origin
// <url>` against another Bots server (staging, a local stack).
//   node --experimental-strip-types scripts/start.ts [--fake] [--origin <url>]
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const { values } = parseArgs({ options: { fake: { type: "boolean" }, origin: { type: "string" } } });
const electron = createRequire(import.meta.url)("electron") as unknown as string;
const env = { ...process.env };
if (values.fake) env.KNIGHTCODE_BOTS_FAKE = "1";
if (values.origin) env.KNIGHTCODE_BOTS_ORIGIN = values.origin;
const child = spawn(electron, [resolve(fileURLToPath(new URL("..", import.meta.url)))], { stdio: "inherit", env });
child.on("exit", (code) => process.exit(code ?? 0));
