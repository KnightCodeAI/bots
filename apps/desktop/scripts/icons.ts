import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const PUBLIC = join(import.meta.dirname, "..", "..", "web", "public");

function ico(png: Buffer, size: number): Buffer {
	const header = Buffer.alloc(22);
	header.writeUInt16LE(0, 0);
	header.writeUInt16LE(1, 2);
	header.writeUInt16LE(1, 4);
	header.writeUInt8(size >= 256 ? 0 : size, 6);
	header.writeUInt8(size >= 256 ? 0 : size, 7);
	header.writeUInt16LE(1, 10);
	header.writeUInt16LE(32, 12);
	header.writeUInt32LE(png.length, 14);
	header.writeUInt32LE(22, 18);
	return Buffer.concat([header, png]);
}

function icns(png: Buffer): Buffer {
	const entry = Buffer.alloc(8);
	entry.write("ic09", 0, "ascii");
	entry.writeUInt32BE(png.length + 8, 4);
	const header = Buffer.alloc(8);
	header.write("icns", 0, "ascii");
	header.writeUInt32BE(png.length + 16, 4);
	return Buffer.concat([header, entry, png]);
}

export function writeIcons(dir: string): string {
	mkdirSync(dir, { recursive: true });
	const small = readFileSync(join(PUBLIC, "icon-192.png"));
	const large = readFileSync(join(PUBLIC, "icon-512.png"));
	writeFileSync(join(dir, "icon.ico"), ico(small, 192));
	writeFileSync(join(dir, "icon.icns"), icns(large));
	writeFileSync(join(dir, "icon.png"), large);
	return join(dir, "icon");
}
