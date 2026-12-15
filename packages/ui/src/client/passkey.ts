type CredentialJson = { id: string; type?: string; transports?: string[] };
type RequestJson = {
	challenge: string;
	rpId?: string;
	timeout?: number;
	userVerification?: UserVerificationRequirement;
	allowCredentials?: CredentialJson[];
};
type CreationJson = {
	challenge: string;
	rp: PublicKeyCredentialRpEntity;
	user: { id: string; name: string; displayName: string };
	pubKeyCredParams: PublicKeyCredentialParameters[];
	timeout?: number;
	attestation?: AttestationConveyancePreference;
	authenticatorSelection?: AuthenticatorSelectionCriteria;
	excludeCredentials?: CredentialJson[];
};
type JsonParsers = {
	parseRequestOptionsFromJSON?: (json: unknown) => PublicKeyCredentialRequestOptions;
	parseCreationOptionsFromJSON?: (json: unknown) => PublicKeyCredentialCreationOptions;
};

const RESPONSE_BYTES = ["clientDataJSON", "authenticatorData", "signature", "userHandle", "attestationObject"] as const;

function checked<T extends { challenge: string }>(json: unknown): T {
	if (!json || typeof json !== "object" || typeof (json as { challenge?: unknown }).challenge !== "string")
		throw new Error("The server sent no passkey challenge.");
	return json as T;
}

const parsers = () => globalThis.PublicKeyCredential as JsonParsers | undefined;

export function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
	return Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));
}

export function toBase64Url(bytes: ArrayBuffer | ArrayBufferView): string {
	const view =
		bytes instanceof ArrayBuffer
			? new Uint8Array(bytes)
			: new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	let binary = "";
	for (const byte of view) binary += String.fromCharCode(byte);
	return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const descriptor = (credential: CredentialJson): PublicKeyCredentialDescriptor => ({
	id: fromBase64Url(credential.id),
	type: "public-key",
	...(credential.transports ? { transports: credential.transports as AuthenticatorTransport[] } : {}),
});

export function passkeyRequestOptions(options: unknown): PublicKeyCredentialRequestOptions {
	const json = checked<RequestJson>(options);
	const parse = parsers()?.parseRequestOptionsFromJSON;
	if (parse) return parse(json);
	return {
		challenge: fromBase64Url(json.challenge),
		...(json.rpId ? { rpId: json.rpId } : {}),
		...(json.timeout !== undefined ? { timeout: json.timeout } : {}),
		...(json.userVerification ? { userVerification: json.userVerification } : {}),
		...(json.allowCredentials ? { allowCredentials: json.allowCredentials.map(descriptor) } : {}),
	};
}

export function passkeyCreationOptions(options: unknown): PublicKeyCredentialCreationOptions {
	const json = checked<CreationJson>(options);
	const parse = parsers()?.parseCreationOptionsFromJSON;
	if (parse) return parse(json);
	return {
		challenge: fromBase64Url(json.challenge),
		rp: json.rp,
		user: { ...json.user, id: fromBase64Url(json.user.id) },
		pubKeyCredParams: json.pubKeyCredParams,
		...(json.timeout !== undefined ? { timeout: json.timeout } : {}),
		...(json.attestation ? { attestation: json.attestation } : {}),
		...(json.authenticatorSelection ? { authenticatorSelection: json.authenticatorSelection } : {}),
		...(json.excludeCredentials ? { excludeCredentials: json.excludeCredentials.map(descriptor) } : {}),
	};
}

export function passkeyCredentialJson(credential: PublicKeyCredential): unknown {
	if (typeof credential.toJSON === "function") return credential.toJSON();
	const response = credential.response as AuthenticatorResponse &
		Partial<Record<(typeof RESPONSE_BYTES)[number], ArrayBuffer | null>> & {
			getTransports?: () => string[];
		};
	const encoded: Record<string, unknown> = {};
	for (const key of RESPONSE_BYTES) {
		const bytes = response[key];
		if (bytes) encoded[key] = toBase64Url(bytes);
	}
	if (response.getTransports) encoded.transports = response.getTransports();
	return {
		id: credential.id,
		rawId: toBase64Url(credential.rawId),
		type: credential.type,
		response: encoded,
		clientExtensionResults: credential.getClientExtensionResults?.() ?? {},
		...(credential.authenticatorAttachment ? { authenticatorAttachment: credential.authenticatorAttachment } : {}),
	};
}
