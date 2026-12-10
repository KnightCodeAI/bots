import { expect, it } from "vitest";
import { cleanSchema } from "../src/connectors/index.ts";

type Schema = { type?: string; description?: string; properties: Record<string, Schema> };

it("writes out a recursive schema to a depth, and leaves no reference or definitions", () => {
	const schema = {
		type: "object",
		properties: { step: { $ref: "#/$defs/step" }, enum: { type: "string" } },
		$defs: {
			step: {
				type: "object",
				properties: { name: { type: "string", enum: ["$ref"] }, next: { $ref: "#/$defs/step" } },
			},
		},
	};
	const cleaned = cleanSchema(schema) as Schema;
	const text = JSON.stringify(cleaned);
	expect(text).not.toContain('"$ref":');
	expect(text).not.toContain("$defs");
	expect(cleaned.properties.step.properties.name).toEqual({ type: "string", enum: ["$ref"] });
	expect(cleaned.properties.enum).toEqual({ type: "string" });
	let node = cleaned.properties.step;
	for (let depth = 1; depth < 4; depth++) node = node.properties.next;
	expect(node.properties.next).toEqual({});
});

it("leaves a schema without references as it was, apart from patterns JavaScript cannot compile", () => {
	const schema = { type: "object", properties: { id: { type: "string", pattern: "(?i)abc" }, n: { type: "integer" } } };
	expect(cleanSchema(schema)).toEqual({
		type: "object",
		properties: { id: { type: "string" }, n: { type: "integer" } },
	});
});

it("writes out a reference to the root and to definitions, and keeps what sits beside a reference", () => {
	const cleaned = cleanSchema({
		type: "object",
		properties: { child: { $ref: "#", description: "a nested node" }, tag: { $ref: "#/definitions/tag" } },
		definitions: { tag: { type: "string" } },
	}) as Schema;
	expect(cleaned.properties.tag).toEqual({ type: "string" });
	expect(cleaned.properties.child.description).toBe("a nested node");
	expect(cleaned.properties.child.type).toBe("object");
});
