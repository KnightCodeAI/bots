export interface LibraryFile {
	id: string;
	name: string;
	mime: string;
	bytes: Uint8Array;
}

export type ReadLibraryFile = (id: string) => Promise<LibraryFile | undefined>;

export interface PinnedFile {
	file: string;
	name: string;
	mimeType: string;
	size: number;
	sha256: string;
}

export type UploadFile = (file: LibraryFile) => Promise<Record<string, unknown>>;

export const APP_FILE_MAX = 15 * 1024 * 1024;

const SLOT_HINT = 'A file from the library: {"file": "<its id>"}, an attachment the owner sent or a file you shared.';

type Node = Record<string, unknown>;
const isNode = (value: unknown): value is Node => typeof value === "object" && value !== null && !Array.isArray(value);
const isSlot = (schema: Node) => schema.file_uploadable === true;

export function fileSlotSchemas(schema: unknown): unknown {
	if (Array.isArray(schema)) return schema.map(fileSlotSchemas);
	if (!isNode(schema)) return schema;
	if (isSlot(schema)) {
		const description = typeof schema.description === "string" && schema.description ? `${schema.description} ` : "";
		return {
			type: "object",
			description: `${description}${SLOT_HINT}`,
			properties: { file: { type: "string", description: "The library file's id." } },
			required: ["file"],
			additionalProperties: false,
		};
	}
	return Object.fromEntries(Object.entries(schema).map(([key, value]) => [key, fileSlotSchemas(value)]));
}

export function hasFileSlots(schema: unknown): boolean {
	if (Array.isArray(schema)) return schema.some(hasFileSlots);
	if (!isNode(schema)) return false;
	return isSlot(schema) || Object.values(schema).some(hasFileSlots);
}

async function mapSlots(schema: unknown, value: unknown, fn: (value: unknown) => Promise<unknown>): Promise<unknown> {
	if (!isNode(schema) || value === undefined || value === null) return value;
	if (isSlot(schema)) return fn(value);
	if (Array.isArray(value)) {
		if (!schema.items) return value;
		const out: unknown[] = [];
		for (const item of value) out.push(await mapSlots(schema.items, item, fn));
		return out;
	}
	for (const key of ["anyOf", "oneOf", "allOf"] as const) {
		const branch = Array.isArray(schema[key]) ? (schema[key] as unknown[]).find(hasFileSlots) : undefined;
		if (branch) return mapSlots(branch, value, fn);
	}
	if (isNode(value) && isNode(schema.properties)) {
		const properties = schema.properties;
		const out: Node = {};
		for (const [key, item] of Object.entries(value))
			out[key] = key in properties ? await mapSlots(properties[key], item, fn) : item;
		return out;
	}
	return value;
}

async function sha256(bytes: Uint8Array): Promise<string> {
	const digest = await crypto.subtle.digest("SHA-256", bytes as Uint8Array<ArrayBuffer>);
	return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

const idOf = (value: unknown): string | undefined =>
	isNode(value) && typeof value.file === "string" && value.file.trim() ? value.file.trim() : undefined;

export async function givesFiles(schema: unknown, args: Record<string, unknown>): Promise<boolean> {
	let found = false;
	await mapSlots(schema, args, async (value) => {
		found = true;
		return value;
	});
	return found;
}

export async function pinFiles(
	schema: unknown,
	args: Record<string, unknown>,
	read: ReadLibraryFile,
): Promise<Record<string, unknown>> {
	return (await mapSlots(schema, args, async (value) => {
		const id = idOf(value);
		if (!id) throw new Error(`A file parameter takes ${SLOT_HINT}`);
		const file = await read(id);
		if (!file)
			throw new Error(
				`There is no file ${id} in this bot's library. Use the id of an attachment or a file you shared.`,
			);
		if (file.bytes.byteLength === 0 || file.bytes.byteLength > APP_FILE_MAX)
			throw new Error(`${file.name} cannot be sent to an app: files go up to 15 MB.`);
		const pinned: PinnedFile = {
			file: file.id,
			name: file.name,
			mimeType: file.mime || "application/octet-stream",
			size: file.bytes.byteLength,
			sha256: await sha256(file.bytes),
		};
		return pinned;
	})) as Record<string, unknown>;
}

export function pinnedFiles(args: unknown): PinnedFile[] {
	if (Array.isArray(args)) return args.flatMap(pinnedFiles);
	if (!isNode(args)) return [];
	if (typeof args.sha256 === "string" && typeof args.name === "string" && typeof args.size === "number")
		return [args as unknown as PinnedFile];
	return Object.values(args).flatMap(pinnedFiles);
}

export async function uploadFiles(
	schema: unknown,
	args: Record<string, unknown>,
	read: ReadLibraryFile,
	upload: UploadFile,
): Promise<Record<string, unknown>> {
	return (await mapSlots(schema, args, async (value) => {
		const pin = value as Partial<PinnedFile>;
		if (!idOf(pin) || typeof pin.sha256 !== "string")
			throw new Error("The file was not checked when the action was asked.");
		const file = await read(pin.file!);
		if (!file || (await sha256(file.bytes)) !== pin.sha256)
			throw new Error(
				`${pin.name ?? "The file"} changed or was removed after the action was asked, so it was not sent.`,
			);
		return upload({ ...file, name: pin.name ?? file.name, mime: pin.mimeType ?? file.mime });
	})) as Record<string, unknown>;
}
