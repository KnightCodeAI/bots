import { type ApiClient, ApiError, type FileKind, type FileRef } from "@heygofer/protocol";

export const ONE_REQUEST_MAX = 4 * 1024 * 1024;
const TRIES = 3;

/** The bytes as base64, built in slices so a large part does not overflow the call stack. */
export function bytesToBase64(bytes: Uint8Array): string {
	let binary = "";
	for (let at = 0; at < bytes.length; at += 0x8000)
		binary += String.fromCharCode(...bytes.subarray(at, Math.min(bytes.length, at + 0x8000)));
	return btoa(binary);
}

async function retried<T>(work: () => Promise<T>): Promise<T> {
	for (let attempt = 1; ; attempt++) {
		try {
			return await work();
		} catch (error) {
			const status = (error as { status?: number }).status;
			if (attempt >= TRIES || (status !== undefined && status >= 400 && status < 500)) throw error;
			await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
		}
	}
}

async function bytesOf(blob: Blob, name: string): Promise<Uint8Array> {
	try {
		return new Uint8Array(await blob.arrayBuffer());
	} catch (cause) {
		const error = new ApiError(
			400,
			"unreadable_file",
			`${name} could not be read. Remove it if it is still attached, then add it again.`,
		);
		throw Object.assign(error, { cause });
	}
}

export async function uploadPicked(
	api: Pick<ApiClient, "uploadFile" | "startUpload" | "uploadPart" | "finishUpload">,
	file: Blob & { name: string },
	meta: { kind: FileKind; botId?: string },
	onProgress?: (share: number) => void,
): Promise<FileRef> {
	const fields = {
		name: file.name,
		mime: file.type || "application/octet-stream",
		kind: meta.kind,
		...(meta.botId ? { botId: meta.botId } : {}),
	};
	if (file.size <= ONE_REQUEST_MAX) {
		const data = bytesToBase64(await bytesOf(file, file.name));
		const ref = await retried(() => api.uploadFile({ ...fields, data }));
		onProgress?.(1);
		return ref;
	}
	const upload = await retried(() => api.startUpload({ ...fields, size: file.size }));
	for (let index = 0; index < upload.parts; index++) {
		const start = index * upload.partBytes;
		const part = await bytesOf(file.slice(start, start + upload.partBytes), file.name);
		const data = bytesToBase64(part);
		await retried(() => api.uploadPart({ id: upload.id, index, data }));
		onProgress?.((index + 1) / upload.parts);
	}
	return retried(() => api.finishUpload({ id: upload.id }));
}
