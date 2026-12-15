import type { ProviderField } from "@heygofer/protocol";

const ACCOUNT: ProviderField = { name: "CLOUDFLARE_ACCOUNT_ID", label: "Account ID" };

const FIELDS: Record<string, ProviderField[]> = {
	azure: [{ name: "AZURE_OPENAI_BASE_URL", label: "Endpoint URL" }],
	"cloudflare-workers-ai": [ACCOUNT],
	"cloudflare-ai-gateway": [ACCOUNT, { name: "CLOUDFLARE_GATEWAY_ID", label: "Gateway ID" }],
	"amazon-bedrock": [{ name: "AWS_REGION", label: "Region", optional: true }],
};

export class ProviderError extends Error {
	override readonly name = "ProviderError";
	readonly status: number;
	readonly code: string;

	constructor(status: number, code: string, message: string) {
		super(message);
		this.status = status;
		this.code = code;
	}
}

export const providerFields = (provider: string): ProviderField[] | undefined => FIELDS[provider];

const isHttps = (value: string) => {
	try {
		return new URL(value).protocol === "https:";
	} catch {
		return false;
	}
};

export function checkedFields(
	provider: string,
	settings: Record<string, string> = {},
): Record<string, string> | undefined {
	const fields = FIELDS[provider] ?? [];
	const unknown = Object.keys(settings).find((name) => !fields.some((field) => field.name === name));
	if (unknown) throw new ProviderError(400, "invalid_field", `${provider} has no setting ${unknown}`);
	const checked: Record<string, string> = {};
	for (const field of fields) {
		const value = settings[field.name]?.trim();
		if (!value) {
			if (!field.optional) throw new ProviderError(400, "invalid_field", `${field.label} is required`);
			continue;
		}
		const valid = field.name === "AZURE_OPENAI_BASE_URL" ? isHttps(value) : /^[\w.-]+$/.test(value);
		if (!valid) throw new ProviderError(400, "invalid_field", `${field.label} is not valid`);
		checked[field.name] = value;
	}
	return Object.keys(checked).length > 0 ? checked : undefined;
}
