import { readFile } from "node:fs/promises";
import { type FakeSeed, seedFrom } from "./seed.ts";

export async function loadSeed(path: string): Promise<FakeSeed> {
	return seedFrom(JSON.parse(await readFile(path, "utf8")) as Partial<FakeSeed>);
}
