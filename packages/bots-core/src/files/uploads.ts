// A large file sent in parts: the client starts an upload with the file's size, sends numbered parts of
// UPLOAD_PART_BYTES (the last one shorter), and finishes it, when the parts become one stored file. One request held
// the whole file as base64 before, so a file over ~75 MB could not be sent at all and a dropped connection lost all of
// it. Each part is sealed with the account's key as it arrives and kept under the account's files folder (so deleting
// the account removes it); an upload not finished within a day is swept the next time the account starts one.
import type { FileKind, FileRef } from "@knightcode/bots-protocol";
import { openBytes, sealBytes } from "../vault/envelope.ts";
import { accountDataKey } from "../vault/keys.ts";
import { type FileStore, putFile } from "./files.ts";

/** The size of every part but the last. */
export const UPLOAD_PART_BYTES = 8 * 1024 * 1024;
/** The largest file an upload takes. */
export const UPLOAD_MAX = 200 * 1024 * 1024;
/** How long an unfinished upload is kept. */
export const UPLOAD_TTL_MS = 24 * 60 * 60 * 1000;

/** What the owner is uploading, as the upload's start named it. */
export interface UploadMeta {
	name: string;
	mime: string;
	kind: FileKind;
	botId?: string;
	size: number;
}

/** Why an upload step was refused, worded for the owner. */
export class UploadError extends Error {}

const folder = (accountId: string) => `files/${accountId}/uploads/`;
const prefix = (accountId: string, id: string) => `${folder(accountId)}${id}/`;
const partKey = (accountId: string, id: string, index: number) =>
	`${prefix(accountId, id)}part-${String(index).padStart(5, "0")}`;
const manifestKey = (accountId: string, id: string) => `${prefix(accountId, id)}manifest`;
// The id carries its start time, so a sweep needs no reads.
const startedAt = (id: string) => Number(/^up_(\d+)_/.exec(id)?.[1] ?? 0);
const VALID_ID = /^up_\d+_[0-9a-f-]{36}$/;

/** How many parts a file of `size` bytes is sent in. */
export const partCount = (size: number) => Math.max(1, Math.ceil(size / UPLOAD_PART_BYTES));

/** The length part `index` of a `size`-byte file must have. */
export const partLength = (size: number, index: number) =>
	Math.min(UPLOAD_PART_BYTES, size - index * UPLOAD_PART_BYTES);

const keyOf = (store: FileStore, accountId: string) =>
	store.database.account(accountId, (sql) => accountDataKey(sql, store.kek, accountId));

async function collect(stream: AsyncIterable<Uint8Array>): Promise<Uint8Array> {
	const chunks: Uint8Array[] = [];
	for await (const chunk of stream) chunks.push(chunk);
	const out = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
	let at = 0;
	for (const chunk of chunks) {
		out.set(chunk, at);
		at += chunk.length;
	}
	return out;
}

/** Deletes the account's uploads started more than UPLOAD_TTL_MS before `now`. */
export async function sweepUploads(store: FileStore, accountId: string, now = Date.now()): Promise<void> {
	const stale: string[] = [];
	for await (const key of store.storage.list(folder(accountId))) {
		const id = key.slice(folder(accountId).length).split("/")[0] ?? "";
		if (now - startedAt(id) > UPLOAD_TTL_MS) stale.push(key);
	}
	if (stale.length) await store.storage.delete(stale);
}

/** Starts an upload of `meta.size` bytes; the client sends its parts next. */
export async function startUpload(
	store: FileStore,
	accountId: string,
	meta: UploadMeta,
	now = Date.now(),
): Promise<{ id: string; partBytes: number; parts: number }> {
	if (!Number.isInteger(meta.size) || meta.size < 1) throw new UploadError("That file is empty.");
	if (meta.size > UPLOAD_MAX)
		throw new UploadError(`That file is more than ${UPLOAD_MAX / 1024 / 1024} MB; send something smaller.`);
	await sweepUploads(store, accountId, now);
	const id = `up_${now}_${crypto.randomUUID()}`;
	const manifest = new TextEncoder().encode(JSON.stringify(meta));
	await store.storage.put(
		manifestKey(accountId, id),
		await sealBytes(await keyOf(store, accountId), manifest, `upload:${id}`),
	);
	return { id, partBytes: UPLOAD_PART_BYTES, parts: partCount(meta.size) };
}

async function manifestOf(store: FileStore, accountId: string, id: string, now: number): Promise<UploadMeta> {
	const gone = new UploadError("That upload has ended or never started; start it again.");
	if (!VALID_ID.test(id) || now - startedAt(id) > UPLOAD_TTL_MS) throw gone;
	const object = await store.storage.get(manifestKey(accountId, id));
	if (!object) throw gone;
	const bytes = await openBytes(await keyOf(store, accountId), await collect(object), `upload:${id}`);
	return JSON.parse(new TextDecoder().decode(bytes)) as UploadMeta;
}

/** Keeps part `index` of the upload. Sending a part again replaces it, so a client retries a failed part as it is. */
export async function putUploadPart(
	store: FileStore,
	accountId: string,
	id: string,
	index: number,
	bytes: Uint8Array,
	now = Date.now(),
): Promise<void> {
	const meta = await manifestOf(store, accountId, id, now);
	if (!Number.isInteger(index) || index < 0 || index >= partCount(meta.size))
		throw new UploadError(`That upload has parts 0 to ${partCount(meta.size) - 1}.`);
	if (bytes.length !== partLength(meta.size, index))
		throw new UploadError(`Part ${index} should be ${partLength(meta.size, index)} bytes, not ${bytes.length}.`);
	await store.storage.put(
		partKey(accountId, id, index),
		await sealBytes(await keyOf(store, accountId), bytes, `upload:${id}:${index}`),
	);
}

/** Joins the upload's parts into one stored file and removes them; refused while a part is missing. */
export async function finishUpload(
	store: FileStore,
	accountId: string,
	id: string,
	now = Date.now(),
): Promise<FileRef> {
	const meta = await manifestOf(store, accountId, id, now);
	const key = await keyOf(store, accountId);
	const whole = new Uint8Array(meta.size);
	const missing: number[] = [];
	for (let index = 0; index < partCount(meta.size); index++) {
		const object = await store.storage.get(partKey(accountId, id, index));
		if (!object) {
			missing.push(index);
			continue;
		}
		whole.set(await openBytes(key, await collect(object), `upload:${id}:${index}`), index * UPLOAD_PART_BYTES);
	}
	if (missing.length)
		throw new UploadError(`Parts ${missing.slice(0, 10).join(", ")} have not arrived; send them, then finish.`);
	const ref = await putFile(
		store,
		accountId,
		{ name: meta.name, kind: meta.kind, mime: meta.mime, ...(meta.botId ? { botId: meta.botId } : {}) },
		whole,
	);
	const keys: string[] = [];
	for await (const object of store.storage.list(prefix(accountId, id))) keys.push(object);
	await store.storage.delete(keys);
	return ref;
}
