import { spawn } from "node:child_process";
import { basename, dirname, join } from "node:path";
import { app } from "electron";

export function squirrelEvent(scheme: string): boolean {
	if (process.platform !== "win32") return false;
	const update = join(dirname(process.execPath), "..", "Update.exe");
	const exe = basename(process.execPath);
	const run = (args: string[]) =>
		spawn(update, args, { detached: true })
			.on("close", () => app.quit())
			.on("error", () => app.quit());
	switch (process.argv[1]) {
		case "--squirrel-install":
		case "--squirrel-updated":
			run([`--createShortcut=${exe}`]);
			return true;
		case "--squirrel-uninstall":
			app.removeAsDefaultProtocolClient(scheme);
			run([`--removeShortcut=${exe}`]);
			return true;
		case "--squirrel-obsolete":
			app.quit();
			return true;
	}
	return false;
}
