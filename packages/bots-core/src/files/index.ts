// The files topic: the file store (sealed bodies in object storage, the index in Postgres), the files the owner
// attaches to a message, a bot's knowledge files, and the tools whose results are files (images, shared files).
export { withAttachedFiles } from "./attachments.ts";
export { isTextFile, READ_FILE_SHOWN, type ReadableFile, readFileTool, readPart } from "./read-file.ts";
export {
	accountPrefixes,
	deleteAccountObjects,
	deleteFile,
	type FileMeta,
	fileRef,
	type FileStore,
	fileUrl,
	getFile,
	listFiles,
	pinFile,
	putFile,
} from "./files.ts";
export {
	availableImageModels,
	botOutput,
	imageTool,
	type PostFiles,
	type SaveOutput,
	SHARE_FILE_MAX,
	shareFileTool,
	VOICE_NOTE_MAX,
	voiceNoteTool,
} from "./output-tools.ts";
export {
	finishUpload,
	partCount,
	partLength,
	putUploadPart,
	startUpload,
	sweepUploads,
	UPLOAD_MAX,
	UPLOAD_PART_BYTES,
	UploadError,
	type UploadMeta,
} from "./uploads.ts";
export { botKnowledge, type Knowledge, knowledgeText, knowledgeTool } from "./knowledge.ts";
