import { base64url, fromBase64url } from "@heygofer/core/auth";

const FLAG_USER_PRESENT = 0x01;
const FLAG_USER_VERIFIED = 0x04;
const FLAG_ATTESTED_CREDENTIAL = 0x40;
const COSE_LABEL = { kty: 1, alg: 3, crv: -1, x: -2, y: -3 };
const COSE_KTY_EC2 = 2;
const COSE_ALG_ES256 = -7;
const COSE_CRV_P256 = 1;

const cborMap = (entries: number) => Uint8Array.of(0xa0 + entries);
const cborText = (value: string) => concat(Uint8Array.of(0x60 + value.length), new TextEncoder().encode(value));
const cborBytes = (bytes: Uint8Array) => concat(Uint8Array.of(0x58, bytes.length), bytes);
const cborInt = (value: number) => Uint8Array.of(value >= 0 ? value : 0x20 + (-1 - value));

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
				Uint8Array.of(FLAG_USER_PRESENT | FLAG_USER_VERIFIED | FLAG_ATTESTED_CREDENTIAL),
				Uint8Array.of(0, 0, 0, 0),
				new Uint8Array(16),
				Uint8Array.of(credentialId.length >>> 8, credentialId.length & 0xff),
				credentialId,
				publicKey,
			);
			const attestationObject = concat(
				cborMap(3),
				cborText("fmt"),
				cborText("none"),
				cborText("attStmt"),
				cborMap(0),
				cborText("authData"),
				cborBytes(authData),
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
			const authenticatorData = concat(rpIdHash, Uint8Array.of(FLAG_USER_PRESENT | FLAG_USER_VERIFIED), Uint8Array.of(counter >>> 24, counter >>> 16, counter >>> 8, counter));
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
	return concat(
		cborMap(5),
		cborInt(COSE_LABEL.kty),
		cborInt(COSE_KTY_EC2),
		cborInt(COSE_LABEL.alg),
		cborInt(COSE_ALG_ES256),
		cborInt(COSE_LABEL.crv),
		cborInt(COSE_CRV_P256),
		cborInt(COSE_LABEL.x),
		cborBytes(x),
		cborInt(COSE_LABEL.y),
		cborBytes(y),
	);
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
