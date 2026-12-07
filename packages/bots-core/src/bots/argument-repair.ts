// Adapted from dusk bot (https://github.com/DuskBotAI/duskbot), server/tool-argument-repair.ts, used with its
// maintainer's permission; see THIRD-PARTY-NOTICES.md. Copyright 2026 dusk bot.
// Models, smaller and local ones most, send well-meant arguments in shapes a schema refuses or misreads: a list as a
// JSON string (which the engine's coercion would otherwise wrap whole as a list of one string), a yes/no as text, a
// camelCase name for a snake_case one, an enum value in the wrong case. Each repair keeps the value's meaning exactly;
// anything else is left for the schema to refuse, and the engine still validates what comes out.

type Json = Record<string, unknown>;
const record = (value: unknown): value is Json => value !== null && typeof value === "object" && !Array.isArray(value);

function types(schema: Json): string[] {
	const declared = schema.type;
	if (typeof declared === "string") return [declared];
	if (Array.isArray(declared)) return declared.filter((type): type is string => typeof type === "string");
	if (record(schema.properties)) return ["object"];
	if (record(schema.items)) return ["array"];
	return [];
}

function accepts(schema: unknown, value: unknown): boolean {
	if (!record(schema)) return false;
	const allowed = types(schema);
	if (!allowed.length) return false;
	const kind =
		value === null
			? "null"
			: Array.isArray(value)
				? "array"
				: typeof value === "number"
					? Number.isInteger(value)
						? "integer"
						: "number"
					: typeof value;
	return allowed.includes(kind) || (kind === "integer" && allowed.includes("number"));
}

function parsedJson(text: string): unknown {
	const trimmed = text.trim();
	if (!/^[[{]/.test(trimmed)) return undefined;
	try {
		return JSON.parse(trimmed);
	} catch {
		return undefined;
	}
}

const snake = (name: string) => name.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
const camel = (name: string) => name.replace(/_([a-z0-9])/g, (_, letter: string) => letter.toUpperCase());

function repairValue(schema: unknown, value: unknown, at: string, repairs: string[]): unknown {
	if (!record(schema) || value === undefined) return value;
	const allowed = types(schema);
	if (typeof value === "string") {
		if (!allowed.includes("string") && (allowed.includes("array") || allowed.includes("object"))) {
			const parsed = parsedJson(value);
			if (
				parsed !== undefined &&
				((Array.isArray(parsed) && allowed.includes("array")) || (record(parsed) && allowed.includes("object")))
			) {
				repairs.push(`${at}: a JSON string read as ${Array.isArray(parsed) ? "a list" : "an object"}`);
				return repairValue(schema, parsed, at, repairs);
			}
		}
		if (!allowed.includes("string") && allowed.includes("boolean") && /^(?:true|false)$/i.test(value.trim())) {
			repairs.push(`${at}: "${value}" read as ${value.trim().toLowerCase()}`);
			return value.trim().toLowerCase() === "true";
		}
		if (Array.isArray(schema.enum) && !schema.enum.includes(value)) {
			const matches = schema.enum.filter(
				(option): option is string => typeof option === "string" && option.toLowerCase() === value.trim().toLowerCase(),
			);
			if (matches.length === 1) {
				repairs.push(`${at}: "${value}" read as "${matches[0]}"`);
				return matches[0];
			}
		}
		return value;
	}
	if (Array.isArray(value)) {
		if (!allowed.includes("array")) return value;
		return value.map((item, index) => repairValue(schema.items, item, `${at}[${index}]`, repairs));
	}
	if (record(value) && allowed.includes("object")) {
		if (allowed.includes("array") || !record(schema.properties)) return value;
		return repairObject(schema, value, at, repairs);
	}
	return value;
}

function repairObject(schema: Json, value: Json, at: string, repairs: string[]): Json {
	const properties = record(schema.properties) ? schema.properties : {};
	const out: Json = {};
	const where = (name: string) => (at ? `${at}.${name}` : name);
	for (const [key, child] of Object.entries(value)) {
		let name = key;
		// A field the tool does not have, under the name it does have in the other case style (or as the plural list).
		if (!Object.hasOwn(properties, key)) {
			const plurals = [`${key}s`, `${key}es`, key.replace(/y$/, "ies")].filter(
				(plural) => record(properties[plural]) && types(properties[plural] as Json).includes("array"),
			);
			const renamed = [snake(key), camel(key), ...plurals].find(
				(candidate) => candidate !== key && Object.hasOwn(properties, candidate) && !Object.hasOwn(value, candidate),
			);
			if (renamed) {
				repairs.push(`${where(key)}: read as ${renamed}`);
				name = renamed;
			}
		}
		const fieldSchema = Object.hasOwn(properties, name) ? properties[name] : undefined;
		out[name] = fieldSchema === undefined ? child : repairValue(fieldSchema, child, where(name), repairs);
	}
	return out;
}

/** The arguments with every meaning-keeping repair `schema` allows, and what changed; undefined when they are not an object. */
export function repairToolArguments(schema: unknown, args: unknown): { args: Json; repairs: string[] } | undefined {
	const repairs: string[] = [];
	let value = args;
	if (typeof value === "string") {
		const parsed = parsedJson(value);
		if (!record(parsed)) return undefined;
		repairs.push("arguments: a JSON string read as an object");
		value = parsed;
	}
	if (!record(value)) return undefined;
	if (!record(schema)) return { args: value, repairs };
	return { args: repairObject(schema, value, "", repairs), repairs };
}
