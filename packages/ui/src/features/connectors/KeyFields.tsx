import type { CatalogEntry } from "@heygofer/protocol";
import { useState } from "react";
import { Input } from "../../primitives/Input.tsx";
import { useResource } from "../../client/store.ts";

const API_KEY = { name: "", label: "API key", secret: true };

export function useKeyFields(entry: CatalogEntry) {
	const needed = entry.auth === "api_key";
	const { data, error } = useResource(needed ? `app-key-fields:${entry.id}` : null, (api) =>
		api.listAppKeyFields({ appId: entry.id }),
	);
	const [values, setValues] = useState<Record<string, string>>({});
	const fields = data?.fields.length ? data.fields : [API_KEY];
	const value = (name: string) => values[name]?.trim() ?? "";
	return {
		needed,
		fields,
		values,
		setValues,
		ready: !needed || ((data !== undefined || error !== undefined) && fields.every((field) => value(field.name))),
		body: (): { apiKey?: string; keys?: Record<string, string> } =>
			!needed
				? {}
				: data?.fields.length
					? { keys: Object.fromEntries(fields.map((field) => [field.name, value(field.name)])) }
					: { apiKey: value("") },
	};
}

export function KeyInputs({
	entry,
	keys,
	of,
}: {
	entry: CatalogEntry;
	keys: ReturnType<typeof useKeyFields>;
	of?: string;
}) {
	if (!keys.needed) return null;
	return keys.fields.map((field) => (
		<Input
			key={field.name}
			type={field.secret ? "password" : "text"}
			autoComplete="off"
			aria-label={of ? `${field.label} of ${of}` : `${entry.name} ${field.label}`}
			placeholder={field.label}
			value={keys.values[field.name] ?? ""}
			onChange={(e) => keys.setValues({ ...keys.values, [field.name]: e.target.value })}
		/>
	));
}
