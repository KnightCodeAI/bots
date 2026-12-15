import { existsSync, mkdirSync, symlinkSync } from "node:fs";
import { dirname, join } from "node:path";

const link = join(import.meta.dirname, "..", "node_modules", "electron");
const target = join(import.meta.dirname, "..", "..", "..", "node_modules", "electron");
if (!existsSync(link) && existsSync(target)) {
	mkdirSync(dirname(link), { recursive: true });
	symlinkSync(target, link, "junction");
}
