import { compile, type JsonSchema, type Validator } from "@knightcode/schema";
import type { Static, TSchema } from "typebox";

export class ProtocolError extends Error {
	readonly path: string;

	constructor(path: string, message: string) {
		super(path ? `${path}: ${message}` : message);
		this.name = "ProtocolError";
		this.path = path;
	}
}

const validators = new WeakMap<TSchema, Validator<unknown>>();

export function parse<S extends TSchema>(schema: S, value: unknown): Static<S> {
	let validator = validators.get(schema);
	if (!validator) validators.set(schema, (validator = compile(schema as unknown as JsonSchema)));
	if (validator.check(value)) return value as Static<S>;
	const unknownTag = unknownDiscriminator(schema, value);
	if (unknownTag)
		throw new ProtocolError(`/${unknownTag.key}`, `unknown ${unknownTag.key} ${JSON.stringify(unknownTag.value)}`);
	const branches = taggedBranches(schema, value);
	if (branches.length > 0) {
		const errors = branches.map((branch) => validatorFor(branch).errors(value)).sort((a, b) => a.length - b.length);
		const [closest] = errors[0] ?? [];
		if (closest) throw new ProtocolError(closest.path, closest.message);
	}
	const [first] = validator.errors(value);
	throw new ProtocolError(first?.path ?? "", first?.message ?? "invalid value");
}

function validatorFor(schema: TSchema): Validator<unknown> {
	let validator = validators.get(schema);
	if (!validator) validators.set(schema, (validator = compile(schema as unknown as JsonSchema)));
	return validator;
}

function taggedBranches(schema: TSchema, value: unknown): TSchema[] {
	if (typeof value !== "object" || value === null || !("anyOf" in schema)) return [];
	for (const key of ["type", "kind"]) {
		const tag = (value as Record<string, unknown>)[key];
		if (tag === undefined) continue;
		const matching = leaves(schema).filter((branch) => {
			const field = (branch as { properties?: Record<string, { const?: unknown }> }).properties?.[key];
			return field !== undefined && "const" in field && field.const === tag;
		});
		if (matching.length > 0) return matching;
	}
	return [];
}

function leaves(schema: TSchema): TSchema[] {
	const branches = (schema as { anyOf?: TSchema[] }).anyOf;
	return branches ? branches.flatMap(leaves) : [schema];
}

function unknownDiscriminator(schema: TSchema, value: unknown): { key: string; value: unknown } | undefined {
	if (typeof value !== "object" || value === null || !("anyOf" in schema)) return undefined;
	for (const key of ["type", "kind"]) {
		const tags = branchTags(schema, key);
		const tag = (value as Record<string, unknown>)[key];
		if (tags.size > 0 && !tags.has(tag)) return { key, value: tag };
	}
	return undefined;
}

function branchTags(schema: TSchema, key: string, tags = new Set<unknown>()): Set<unknown> {
	const branches = (schema as { anyOf?: TSchema[] }).anyOf ?? [];
	for (const branch of branches) {
		const tag = (branch as { properties?: Record<string, { const?: unknown }> }).properties?.[key];
		if (tag && "const" in tag) tags.add(tag.const);
		else branchTags(branch, key, tags);
	}
	return tags;
}
