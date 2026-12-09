// Routes: conversations, files and approvals; voice and live calls; large uploads; memory; the computer.
import {
	ApprovalSchema,
	BotSchema,
	ComputerStateSchema,
	ConversationViewSchema,
	FileKindSchema,
	FileRefSchema,
	MaintenanceActionSchema,
	NoteSchema,
	OpenWorkItemSchema,
	SkillDraftSchema,
	SkillSchema,
} from "../entities.ts";
import { Id, None, Obj, Ok, Opt, SkillFields, SpeechProviderSchema, Url, route } from "./define.ts";
import { Type } from "typebox";

export const CONVERSATION_ROUTES = [
	// Conversations, files, approvals
	route(
		"getHistory",
		"POST",
		"/api/bots/:botId/history",
		// With a routine: only its conversation (its runs and what was said in it).
		Obj({ botId: Id, before: Opt(Id), limit: Opt(Type.Number()), routineId: Opt(Id) }),
		ConversationViewSchema,
	),
	route(
		"getGroupHistory",
		"POST",
		"/api/groups/:groupId/history",
		Obj({ groupId: Id, before: Opt(Id), limit: Opt(Type.Number()) }),
		ConversationViewSchema,
	),
	route(
		"reactInGroup",
		"POST",
		"/api/groups/:groupId/entries/:entryId/reactions",
		Obj({ groupId: Id, entryId: Id, emoji: Type.String() }),
		Ok,
	),
	/** The full exchange behind a "Messaged <bot>" or "Message from <bot>" row, read-only. */
	route(
		"getExchange",
		"GET",
		"/api/bots/:botId/exchanges/:entryId",
		Obj({ botId: Id, entryId: Id }),
		Obj({
			peerBotId: Id,
			messages: Type.Array(
				Obj({
					from: Id,
					intent: Type.Union([
						Type.Literal("request"),
						Type.Literal("question"),
						Type.Literal("status"),
						Type.Literal("result"),
					]),
					text: Type.String({ maxLength: 8000 }),
					createdAt: Type.Number(),
				}),
			),
		}),
	),
	/** A short-lived address for an MCP App panel, on the sandbox origin. */
	route("getPanelUrl", "GET", "/api/bots/:botId/entries/:entryId/panel", Obj({ botId: Id, entryId: Id }), Url),
	/** An action from an MCP App panel; it goes through the same approval policy as the model's actions. */
	route(
		"appAction",
		"POST",
		"/api/bots/:botId/entries/:entryId/app-action",
		Obj({ botId: Id, entryId: Id, action: Type.Unknown() }),
		Obj({ result: Opt(Type.Unknown()), approval: Opt(ApprovalSchema) }),
	),
	route(
		"react",
		"POST",
		"/api/bots/:botId/entries/:entryId/reactions",
		Obj({ botId: Id, entryId: Id, emoji: Type.String() }),
		Ok,
	),
	route(
		"undoSettingsChange",
		"POST",
		"/api/bots/:botId/entries/:entryId/undo",
		Obj({ botId: Id, entryId: Id }),
		BotSchema,
	),
	route(
		"saveSkillDraft",
		"POST",
		"/api/bots/:botId/entries/:entryId/save-skill",
		Obj({ botId: Id, entryId: Id, ...SkillFields }),
		SkillSchema,
	),
	route(
		"discardSkillDraft",
		"POST",
		"/api/bots/:botId/entries/:entryId/discard-skill",
		Obj({ botId: Id, entryId: Id }),
		Ok,
	),
	/**
	 * Answers a secret-request card: a value saves it to the vault (write-only; a login's value is its password, with
	 * `username`), `savedId` picks a login already saved for the site, `myself` says the owner signs in on the bot's
	 * screen, and none of them dismisses it.
	 */
	route(
		"answerSecretRequest",
		"POST",
		"/api/bots/:botId/entries/:entryId/secret",
		Obj({
			botId: Id,
			entryId: Id,
			value: Opt(Type.String({ minLength: 1 })),
			username: Opt(Type.String({ maxLength: 500 })),
			once: Opt(Type.Boolean()),
			savedId: Opt(Id),
			myself: Opt(Type.Boolean()),
		}),
		Ok,
	),
	route(
		"linkPreview",
		"POST",
		"/api/link-preview",
		Obj({ url: Type.String() }),
		Obj({
			title: Opt(Type.String()),
			description: Opt(Type.String()),
			image: Opt(Type.String()),
			site: Opt(Type.String()),
		}),
	),
	// Voice: whether the account can be heard (an OpenAI, Groq or OpenRouter key) and can hear its bots (an OpenAI
	// key), one spoken clip's words, and a reply as speech (MP3, base64; none when nothing in it is worth saying).
	route(
		"voiceStatus",
		"GET",
		"/api/voice",
		Obj({}),
		Obj({
			hears: Type.Boolean(),
			speaks: Type.Boolean(),
			voices: Type.Array(Type.String()),
			/** Each speech service: whether the owner's key for it is added, and its voices. */
			providers: Opt(
				Type.Array(
					Obj({
						id: SpeechProviderSchema,
						name: Type.String(),
						connected: Type.Boolean(),
						voices: Type.Array(Obj({ id: Type.String(), name: Type.String() })),
					}),
				),
			),
		}),
	),
	route(
		"connectSpeechProvider",
		"PUT",
		"/api/voice/providers/:provider",
		Obj({ provider: SpeechProviderSchema, apiKey: Type.String({ maxLength: 300 }) }),
		Ok,
	),
	route(
		"disconnectSpeechProvider",
		"DELETE",
		"/api/voice/providers/:provider",
		Obj({ provider: SpeechProviderSchema }),
		Ok,
	),
	route(
		"transcribeVoice",
		"POST",
		"/api/voice/transcribe",
		Obj({ /** Base64 audio. */ audio: Type.String(), mime: Type.String(), language: Opt(Type.String()) }),
		Obj({ text: Type.String() }),
	),
	route(
		"speakText",
		"POST",
		"/api/voice/speak",
		Obj({
			text: Type.String(),
			voice: Opt(Type.String()),
			speed: Opt(Type.Number()),
			provider: Opt(SpeechProviderSchema),
		}),
		Obj({ /** Base64 audio (MP3, or WAV from Gemini). */ audio: Opt(Type.String()), mime: Opt(Type.String()) }),
	),
	// A live call: the browser's WebRTC offer goes in, the session's answer comes back; the owner's OpenAI key stays on
	// the server, which hands what the owner says to the bot and its answers to the voice.
	route(
		"startLiveCall",
		"POST",
		"/api/bots/:botId/live-call",
		Obj({ botId: Id, sdp: Type.String({ maxLength: 65_536 }), voice: Opt(Type.String({ maxLength: 40 })) }),
		Obj({ callId: Type.String(), sdp: Type.String() }),
	),
	route(
		"endLiveCall",
		"POST",
		"/api/live-call/end",
		Obj({ callId: Type.String({ maxLength: 120 }) }),
		Obj({ ended: Type.Boolean() }),
	),
	/** A finished voice call's record in the chat: how long it was, the owner's turns, and approvals answered by voice. */
	route(
		"recordCall",
		"POST",
		"/api/bots/:botId/calls",
		Obj({
			botId: Id,
			startedAt: Type.Number(),
			endedAt: Type.Number(),
			turns: Type.Integer({ minimum: 0, maximum: 10_000 }),
			approvals: Type.Integer({ minimum: 0, maximum: 1_000 }),
			live: Opt(Type.Boolean()),
		}),
		Obj({ recorded: Type.Boolean() }),
	),
	route(
		"uploadFile",
		"POST",
		"/api/files",
		Obj({
			name: Type.String(),
			mime: Type.String(),
			kind: FileKindSchema,
			botId: Opt(Id),
			/** Base64 file content. */ data: Type.String(),
		}),
		FileRefSchema,
	),
	// A large file in parts: start with its size, send each part (base64, `partBytes` long but the last), then finish.
	// A part sent again replaces it, so a failed one is simply sent again.
	route(
		"startUpload",
		"POST",
		"/api/uploads",
		Obj({
			name: Type.String(),
			mime: Type.String(),
			kind: FileKindSchema,
			botId: Opt(Id),
			size: Type.Integer({ minimum: 1 }),
		}),
		Obj({ id: Id, partBytes: Type.Integer(), parts: Type.Integer() }),
	),
	route(
		"uploadPart",
		"POST",
		"/api/uploads/:id/part",
		Obj({ id: Id, index: Type.Integer({ minimum: 0 }), /** Base64 part content. */ data: Type.String() }),
		Obj({ ok: Type.Boolean() }),
	),
	route("finishUpload", "POST", "/api/uploads/:id/finish", Obj({ id: Id }), FileRefSchema),
	route(
		"listFiles",
		"POST",
		"/api/files/query",
		Obj({ botId: Opt(Id), kind: Opt(FileKindSchema) }),
		Obj({ files: Type.Array(FileRefSchema) }),
	),
	route("deleteFile", "DELETE", "/api/files/:id", Obj({ id: Id }), Ok),
	/** Pins a file to the top of its bot's Library, or unpins it. */
	route("pinFile", "PUT", "/api/files/:id/pin", Obj({ id: Id, pinned: Type.Boolean() }), FileRefSchema),
	/** A short-lived download URL for one of the user's files. */
	route("getFile", "GET", "/api/files/:id", Obj({ id: Id }), Obj({ file: FileRefSchema, url: Type.String() })),
	route(
		"listApprovals",
		"POST",
		"/api/approvals",
		Obj({ botId: Opt(Id) }),
		Obj({ approvals: Type.Array(ApprovalSchema) }),
	),
	route(
		"answerApproval",
		"POST",
		"/api/approvals/:id",
		Obj({
			id: Id,
			decision: Type.Union([Type.Literal("allow"), Type.Literal("always"), Type.Literal("deny")]),
			/** A passkey assertion for spending approvals: its challenge is the UTF-8 bytes of the approval's digest. */
			passkey: Opt(Type.Unknown()),
		}),
		Obj({
			result: Type.Union([
				Type.Literal("ok"),
				Type.Literal("used"),
				Type.Literal("changed"),
				Type.Literal("expired"),
				Type.Literal("revoked"),
				/** "Always allow" with the Always allow list full: nothing was answered, and the card still waits. */
				Type.Literal("full"),
			]),
			approval: ApprovalSchema,
		}),
	),

	// Memory
	route("listNotes", "GET", "/api/bots/:botId/notes", Obj({ botId: Id }), Obj({ notes: Type.Array(NoteSchema) })),
	route("getNote", "GET", "/api/bots/:botId/notes/:name", Obj({ botId: Id, name: Id }), NoteSchema),
	route("deleteNote", "DELETE", "/api/bots/:botId/notes/:name", Obj({ botId: Id, name: Id }), Ok),
	/** Keeps a note written after outside text: the bot sees it from now on. */
	route("approveNote", "POST", "/api/bots/:botId/notes/:name/approve", Obj({ botId: Id, name: Id }), Ok),
	route("bringBackNote", "POST", "/api/bots/:botId/notes/:name/bring-back", Obj({ botId: Id, name: Id }), Ok),
	route(
		"shareNotes",
		"POST",
		"/api/bots/:botId/notes/share",
		Obj({ botId: Id, names: Type.Array(Id) }),
		Obj({ shared: Type.Number(), keptPrivate: Type.Number() }),
	),
	route("getSharedMemory", "GET", "/api/memory", None, Obj({ notes: Type.Array(NoteSchema), summary: Type.String() })),
	route(
		"listOpenWork",
		"GET",
		"/api/bots/:botId/open-work",
		Obj({ botId: Id }),
		Obj({ items: Type.Array(OpenWorkItemSchema) }),
	),
	route(
		"addOpenWork",
		"POST",
		"/api/bots/:botId/open-work",
		Obj({ botId: Id, text: Type.String({ minLength: 1 }) }),
		OpenWorkItemSchema,
	),
	route(
		"updateOpenWork",
		"PATCH",
		"/api/bots/:botId/open-work/:id",
		Obj({ botId: Id, id: Id, text: Opt(Type.String()), done: Opt(Type.Boolean()) }),
		OpenWorkItemSchema,
	),
	route("deleteOpenWork", "DELETE", "/api/bots/:botId/open-work/:id", Obj({ botId: Id, id: Id }), Ok),

	// The computer
	/** The shared computer; with `botId`, the computer that bot runs on (its own, when it has one). */
	route("getComputer", "POST", "/api/computer", Obj({ botId: Opt(Id) }), ComputerStateSchema),
	route(
		"getScreen",
		"POST",
		"/api/computer/screen",
		Obj({ botId: Id, mode: Type.Union([Type.Literal("view"), Type.Literal("control")]) }),
		Url,
	),
	route("setControl", "POST", "/api/computer/control", Obj({ botId: Id, take: Type.Boolean() }), ComputerStateSchema),
	route(
		"runMaintenance",
		"POST",
		"/api/computer/maintenance",
		Obj({ action: MaintenanceActionSchema, botId: Opt(Id) }),
		ComputerStateSchema,
	),
	route("getSetupScript", "POST", "/api/computer/setup", Obj({ botId: Opt(Id) }), Obj({ script: Type.String() })),
	route(
		"putSetupScript",
		"PUT",
		"/api/computer/setup",
		Obj({ script: Type.String(), botId: Opt(Id) }),
		Obj({ script: Type.String() }),
	),
	route("protectedInput", "POST", "/api/computer/protected-input", Obj({ botId: Id, value: Type.String() }), Ok),
	route(
		"startTeaching",
		"POST",
		"/api/bots/:botId/teach",
		Obj({ botId: Id, goal: Type.String({ minLength: 1 }) }),
		Obj({ sessionId: Id }),
	),
	route(
		"stopTeaching",
		"POST",
		"/api/bots/:botId/teach/:sessionId/stop",
		Obj({ botId: Id, sessionId: Id }),
		SkillDraftSchema,
	),
	/** Stops recording and drops it without drafting a skill. */
	route("discardTeaching", "POST", "/api/bots/:botId/teach/:sessionId/discard", Obj({ botId: Id, sessionId: Id }), Ok),
] as const;
