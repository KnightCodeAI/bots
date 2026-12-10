// The route table's building blocks: one route's shape, and the schemas several areas' routes share.
import { BotSchema, RoutineChainSchema, RoutineSchema, RoutineWatchSchema } from "../entities.ts";
import { type Static, type TObject, type TProperties, type TSchema, Type } from "typebox";

export type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

/**
 * One HTTP call. Path params (`:name`) are the ids that name what the call acts on, and are fields of `request`; every
 * other field travels in the JSON body, never in the address. A GET takes nothing but its path params, so a read with
 * options (a search, a filter, a page) is a POST.
 */
export interface RouteDef<N extends string = string, Q extends TObject = TObject, S extends TSchema = TSchema> {
	readonly name: N;
	readonly method: HttpMethod;
	readonly path: string;
	readonly request: Q;
	readonly response: S;
}

export const route = <N extends string, Q extends TObject, S extends TSchema>(
	name: N,
	method: HttpMethod,
	path: string,
	request: Q,
	response: S,
): RouteDef<N, Q, S> => ({ name, method, path, request, response });

export const Id = Type.String({ minLength: 1 });

export const Opt = <T extends TSchema>(schema: T) => Type.Optional(schema);

export const Obj = <P extends TProperties>(properties: P) => Type.Object(properties);

export const None = Obj({});

export const Ok = Obj({ ok: Type.Literal(true) });

export const Url = Obj({ url: Type.String(), expiresAt: Opt(Type.Number()) });

export const BotFields = Type.Partial(
	Type.Pick(BotSchema, [
		"name",
		"purpose",
		"instructions",
		"model",
		"avatar",
		"approvals",
		"computerAccess",
		"notify",
		"preparation",
		"showTools",
		"disabledTools",
		"privateComputer",
		"sites",
		"caps",
		"suggestSkills",
		"finishCheck",
		"starters",
		"pinned",
		"sectionId",
	]),
).properties;

export const RoutineFields = {
	...Type.Pick(RoutineSchema, [
		"name",
		"prompt",
		"triggers",
		"grant",
		"active",
		"color",
		"model",
		"note",
		"tellOnly",
		"whenBusy",
	]).properties,
	/** Null clears an end date or an outcome on update. */
	endsAt: Opt(Type.Union([Type.Number(), Type.Null()])),
	until: Opt(Type.Union([Type.String({ maxLength: 500 }), Type.Null()])),
	/** Its links to other routines and bots; null clears them. */
	chain: Opt(Type.Union([RoutineChainSchema, Type.Null()])),
	/** What it watches; null stops watching. */
	watch: Opt(Type.Union([RoutineWatchSchema, Type.Null()])),
};

export const SkillFields = {
	name: Type.String({ minLength: 1 }),
	description: Type.String(),
	content: Type.String(),
	ownerOnly: Opt(Type.Boolean()),
};

export const Selection = Type.Array(Type.Number());

/** The speech services a bot may speak with (and some hear with), each with the owner's own key. */
export const SpeechProviderSchema = Type.Union([
	Type.Literal("openai"),
	Type.Literal("elevenlabs"),
	Type.Literal("deepgram"),
	Type.Literal("cartesia"),
	Type.Literal("gemini"),
	Type.Literal("grok"),
	Type.Literal("fish"),
]);

export type SpeechProviderName = Static<typeof SpeechProviderSchema>;
