// Values many records share: ids, times, and the small schemas several areas use.
import { type Static, type TSchema, Type } from "typebox";

export const Id = Type.String({ minLength: 1 });

/** Milliseconds since the Unix epoch. */
export const Time = Type.Number();

export const Json = Type.Unknown();

export const Opt = <T extends TSchema>(schema: T) => Type.Optional(schema);

export const Lit = <const V extends string[]>(values: readonly [...V]) => Type.Enum(values);

// ─── Shared values ──────────────────────────────────────────────────────────

/** A model chosen by the user: provider id, model id and an optional thinking level. Never a constant. */
export const ModelRefSchema = Type.Object({ provider: Id, modelId: Id, thinking: Opt(Type.String()) });

export type ModelRef = Static<typeof ModelRefSchema>;

/** Models the user starred, shown first in every model picker. */
export const FavoriteModelsSchema = Type.Array(Type.Object({ provider: Id, modelId: Id }), { maxItems: 100 });

export const ApprovalModeSchema = Lit(["never", "auto", "ask"] as const);

export type ApprovalMode = Static<typeof ApprovalModeSchema>;

/** When a bot notifies the user. */
export const NotifySchema = Lit(["finish", "input", "never"] as const);

export type Notify = Static<typeof NotifySchema>;

export const PermissionLevelSchema = Lit(["auto", "approval", "blocked"] as const);

export type PermissionLevel = Static<typeof PermissionLevelSchema>;

export const FileKindSchema = Lit(["attachment", "bot-output", "knowledge"] as const);

export type FileKind = Static<typeof FileKindSchema>;

export const FileRefSchema = Type.Object({
	id: Id,
	name: Type.String(),
	size: Type.Number(),
	mime: Type.String(),
	kind: FileKindSchema,
	botId: Opt(Id),
	createdAt: Time,
	/** Pinned to the top of its bot's Library. */
	pinned: Opt(Type.Boolean()),
});

export type FileRef = Static<typeof FileRefSchema>;
