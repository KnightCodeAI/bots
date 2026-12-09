import { base64url, fromBase64url } from "@bots/core/auth";

export interface TestPasskey {
	id: string;
	publicKey: Uint8Array;
	assert(challenge: string, origin: string): Promise<unknown>;
	register(challenge: string, origin: string): Promise<unknown>;
}

export async function testPasskey(): Promise<TestPasskey> {
	const keys = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
	const raw = new Uint8Array((await crypto.subtle.exportKey("raw", keys.publicKey)) as ArrayBuffer);
	const id = base64url(crypto.getRandomValues(new Uint8Array(16)));
	let counter = 0;
	const publicKey = coseKey(raw.slice(1, 33), raw.slice(33, 65));
	return {
		id,
		publicKey,
		async register(challenge, origin) {
			const clientData = new TextEncoder().encode(JSON.stringify({ type: "webauthn.create", challenge, origin, crossOrigin: false }));
			const rpIdHash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(new URL(origin).hostname)));
			const credentialId = fromBase64url(id);
			const authData = concat(
				rpIdHash,
				Uint8Array.of(0x45),
				Uint8Array.of(0, 0, 0, 0),
				new Uint8Array(16),
				Uint8Array.of(credentialId.length >>> 8, credentialId.length & 0xff),
				credentialId,
				publicKey,
			);
			const text = (value: string) => concat(Uint8Array.of(0x60 + value.length), new TextEncoder().encode(value));
			const attestationObject = concat(
				Uint8Array.of(0xa3),
				text("fmt"),
				text("none"),
				text("attStmt"),
				Uint8Array.of(0xa0),
				text("authData"),
				Uint8Array.of(0x58, authData.length),
				authData,
			);
			return {
				id,
				rawId: id,
				type: "public-key",
				response: { clientDataJSON: base64url(clientData), attestationObject: base64url(attestationObject), transports: ["internal"] },
				clientExtensionResults: {},
			};
		},
		async assert(challenge, origin) {
			const clientData = new TextEncoder().encode(JSON.stringify({ type: "webauthn.get", challenge, origin, crossOrigin: false }));
			const rpIdHash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(new URL(origin).hostname)));
			counter++;
			const authenticatorData = concat(rpIdHash, Uint8Array.of(0x05), Uint8Array.of(counter >>> 24, counter >>> 16, counter >>> 8, counter));
			const clientHash = new Uint8Array(await crypto.subtle.digest("SHA-256", clientData));
			const signature = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, keys.privateKey, concat(authenticatorData, clientHash)));
			return {
				id,
				rawId: id,
				type: "public-key",
				response: {
					clientDataJSON: base64url(clientData),
					authenticatorData: base64url(authenticatorData),
					signature: base64url(derSignature(signature)),
				},
				clientExtensionResults: {},
			};
		},
	};
}

function coseKey(x: Uint8Array, y: Uint8Array): Uint8Array {
	return concat(Uint8Array.of(0xa5, 0x01, 0x02, 0x03, 0x26, 0x20, 0x01, 0x21, 0x58, 0x20), x, Uint8Array.of(0x22, 0x58, 0x20), y);
}

function derSignature(raw: Uint8Array): Uint8Array {
	const integer = (bytes: Uint8Array) => {
		let start = 0;
		while (start < bytes.length - 1 && bytes[start] === 0) start++;
		const trimmed = bytes.slice(start);
		const body = trimmed[0]! & 0x80 ? concat(Uint8Array.of(0), trimmed) : trimmed;
		return concat(Uint8Array.of(0x02, body.length), body);
	};
	const sequence = concat(integer(raw.slice(0, 32)), integer(raw.slice(32)));
	return concat(Uint8Array.of(0x30, sequence.length), sequence);
}

function concat(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
	const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
	let offset = 0;
	for (const part of parts) {
		out.set(part, offset);
		offset += part.length;
	}
	return out;
}
