// A skill's files (Agent Skills folders): references the bot reads when it needs them, scripts it runs on its computer,
// assets it copies. Paths are relative to the skill's folder; nothing here ever runs a file. The skills library
// (library.ts) keeps them.
import type { SkillFileUpload } from "@knightcode/bots-protocol";

/** One file. */
export const SKILL_FILE_MAX = 1024 * 1024;
export const SKILL_FILES_MAX = 100;
/** All of one skill's files together. */
export const SKILL_BYTES_MAX = 10 * 1024 * 1024;
const PATH_MAX = 200;

/**
 * `path` as stored: forward slashes, relative, no "." or ".." parts, no hidden or control characters, and never the
 * skill's own SKILL.md (that is its steps). Throws with a sentence the owner can act on.
 */
export function skillFilePath(path: string): string {
	const clean = path.trim().replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+/g, "/");
	const parts = clean.split("/");
	if (!clean || clean.startsWith("/") || /^[a-z]:/i.test(clean))
		throw new Error(`"${path}" is not a path inside the skill's folder.`);
	if (parts.some((part) => !part || part === "." || part === ".."))
		throw new Error(`"${path}" is not a path inside the skill's folder.`);
	if (/[\u0000-\u001f\u007f]/.test(clean)) throw new Error(`"${path}" has characters a file name cannot have.`);
	if (clean.length > PATH_MAX) throw new Error(`A file path is at most ${PATH_MAX} characters.`);
	if (clean.toLowerCase() === "skill.md") throw new Error("SKILL.md is the skill's steps; edit them above instead.");
	return clean;
}

/** The bytes of an upload; throws when base64 does not decode. */
export function uploadBytes(file: SkillFileUpload): Uint8Array {
	if (file.encoding !== "base64") return new TextEncoder().encode(file.content);
	try {
		return Uint8Array.from(atob(file.content.replace(/\s+/g, "")), (char) => char.charCodeAt(0));
	} catch {
		throw new Error(`"${file.path}" did not arrive whole (bad base64).`);
	}
}

/** The text of `bytes` when they are UTF-8 text (no NUL bytes); undefined for anything else. */
export function textOf(bytes: Uint8Array): string | undefined {
	if (bytes.includes(0)) return undefined;
	try {
		return new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(bytes);
	} catch {
		return undefined;
	}
}

export function toBase64(bytes: Uint8Array): string {
	let binary = "";
	for (let start = 0; start < bytes.length; start += 0x8000)
		binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
	return btoa(binary);
}
