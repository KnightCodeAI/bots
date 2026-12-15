import type { Trigger } from "@heygofer/protocol";
import type { Sql } from "@heygofer/ports";
import { randomToken, sha256 } from "../auth/util.ts";
import { sameSignature } from "../auth/util.ts";
import { asOutsideText, type TriggerEvent, type TriggerMatch } from "./triggers.ts";

export async function mintWebhook(
	sql: Sql,
	input: { routineId: string; botId: string; accountId: string; origin: string },
): Promise<{ id: string; url: string }> {
	const id = `wh_${randomToken(9)
		.toLowerCase()
		.replace(/[^a-z0-9]/g, "")}`;
	const secret = randomToken(24);
	await sql.query("DELETE FROM routine_triggers WHERE routine_id = $1 AND kind = 'webhook'", [input.routineId]);
	await sql.query(
		"INSERT INTO routine_triggers (routine_id, bot_id, account_id, kind, route_key, secret_hash) VALUES ($1, $2, $3, 'webhook', $4, $5)",
		[input.routineId, input.botId, input.accountId, id, await sha256(secret)],
	);
	return { id, url: `${input.origin}/hooks/w/${id}/${secret}` };
}

export const DELIVERY_HEADERS = [
	"webhook-id",
	"svix-id",
	"x-github-delivery",
	"x-gitlab-event-uuid",
	"x-delivery-id",
	"idempotency-key",
] as const;
export const EVENT_HEADERS = ["x-github-event", "x-gitlab-event", "x-event-type", "x-event-key"] as const;

const LEAVES_MAX = 300;
const DEPTH_MAX = 8;
const VALUE_MAX = 500;

function leaves(value: unknown, path = "", out: Record<string, string> = {}, depth = 0): Record<string, string> {
	if (Object.keys(out).length >= LEAVES_MAX) return out;
	if (value === null || typeof value !== "object") {
		if (path) out[path] = String(value).slice(0, VALUE_MAX);
		return out;
	}
	if (depth >= DEPTH_MAX) return out;
	for (const [key, inner] of Object.entries(value as Record<string, unknown>))
		leaves(inner, path ? `${path}.${key}` : key, out, depth + 1);
	return out;
}

export function filterPath(path: string): string {
	const trimmed = path.trim();
	if (trimmed.startsWith("/"))
		return trimmed
			.slice(1)
			.split("/")
			.map((part) => part.replaceAll("~1", "/").replaceAll("~0", "~"))
			.join(".");
	return trimmed.replace(/^\$\.?/, "");
}

const FIELD = "f:";

export async function webhookEvent(
	sql: Sql,
	input: { id: string; secret: string; body: string; userAgent?: string; headers?: Record<string, string | undefined> },
): Promise<TriggerEvent | undefined> {
	const { rows } = await sql.query<{ secret_hash: string }>(
		"SELECT secret_hash FROM routine_triggers WHERE kind = 'webhook' AND route_key = $1",
		[input.id],
	);
	if (!rows[0] || !sameSignature(rows[0].secret_hash, await sha256(input.secret))) return undefined;
	return webhookEventOf(input);
}

export function webhookEventOf(input: {
	id: string;
	body: string;
	userAgent?: string;
	headers?: Record<string, string | undefined>;
	sender?: string;
}): TriggerEvent {
	const headers = input.headers ?? {};
	let parsed: unknown;
	try {
		parsed = JSON.parse(input.body);
	} catch {}
	const body = parsed !== null && typeof parsed === "object" ? (parsed as Record<string, unknown>) : undefined;
	const named = (value: unknown) =>
		typeof value === "string" && value.trim() ? value.trim().slice(0, 256) : undefined;
	const type =
		EVENT_HEADERS.map((name) => named(headers[name])).find(Boolean) ??
		named(body?.type) ??
		named(body?.event) ??
		named(body?.event_type) ??
		named(body?.eventType);
	const delivery = DELIVERY_HEADERS.map((name) => named(headers[name])).find(Boolean);
	const values = body ? leaves(body) : {};
	return {
		kind: "webhook",
		routeKey: input.id,
		title: type ? `Webhook ${input.id}: ${type}` : `Webhook ${input.id}`,
		text: asOutsideText(
			input.sender ?? `a webhook (${input.userAgent ?? "unknown sender"})`,
			input.body.slice(0, 100_000),
		),
		fields: {
			id: input.id,
			...(type ? { type } : {}),
			...(delivery ? { delivery } : {}),
			...Object.fromEntries(Object.entries(values).map(([path, value]) => [`${FIELD}${path}`, value])),
		},
	};
}

export function withoutBodyValues(event: TriggerEvent): TriggerEvent {
	if (event.kind !== "webhook") return event;
	return {
		...event,
		fields: Object.fromEntries(Object.entries(event.fields).filter(([key]) => !key.startsWith(FIELD))),
	};
}

export function webhookSkip(trigger: Extract<Trigger, { kind: "webhook" }>, event: TriggerEvent): string | undefined {
	if (trigger.id && trigger.id !== event.routeKey) return "it is another routine's webhook";
	if (trigger.eventType && trigger.eventType !== event.fields.type)
		return event.fields.type
			? `its type is "${event.fields.type}", and the routine takes only "${trigger.eventType}"`
			: `it names no type, and the routine takes only "${trigger.eventType}"`;
	for (const filter of trigger.filters ?? []) {
		const path = filterPath(filter.path);
		const value = event.fields[`${FIELD}${path}`];
		if (value !== filter.equals)
			return value === undefined
				? `it has no ${path}, and the routine takes only ${path} = ${filter.equals}`
				: `its ${path} is "${value}", and the routine takes only ${path} = ${filter.equals}`;
	}
	return undefined;
}

export const webhookMatches: TriggerMatch<"webhook"> = (trigger: Extract<Trigger, { kind: "webhook" }>, event) =>
	webhookSkip(trigger, event) === undefined;
