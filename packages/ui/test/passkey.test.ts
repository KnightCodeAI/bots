import { describe, expect, it } from "vitest";
import {
	fromBase64Url,
	passkeyCreationOptions,
	passkeyCredentialJson,
	passkeyRequestOptions,
	toBase64Url,
} from "../src/client/passkey.ts";

const bytes = (...values: number[]) => new Uint8Array(values);

describe("passkey JSON where the browser has no JSON parsers", () => {
	it("decodes the request's challenge and allowed credential ids to bytes", () => {
		const options = passkeyRequestOptions({
			challenge: toBase64Url(bytes(250, 251, 252)),
			rpId: "bots.example",
			userVerification: "required",
			allowCredentials: [{ id: toBase64Url(bytes(1, 2, 255)), type: "public-key", transports: ["internal"] }],
		});
		expect([...new Uint8Array(options.challenge as ArrayBuffer)]).toEqual([250, 251, 252]);
		expect(options.rpId).toBe("bots.example");
		expect(options.allowCredentials?.map((credential) => [...new Uint8Array(credential.id as ArrayBuffer)])).toEqual([
			[1, 2, 255],
		]);
		expect(options.allowCredentials?.[0]?.transports).toEqual(["internal"]);
	});

	it("decodes the creation's challenge, user id and excluded ids", () => {
		const options = passkeyCreationOptions({
			challenge: toBase64Url(bytes(9)),
			rp: { name: "Bots", id: "bots.example" },
			user: { id: toBase64Url(bytes(7, 7)), name: "owner@example.com", displayName: "Owner" },
			pubKeyCredParams: [{ type: "public-key", alg: -7 }],
			excludeCredentials: [{ id: toBase64Url(bytes(3)) }],
		});
		expect([...new Uint8Array(options.challenge as ArrayBuffer)]).toEqual([9]);
		expect([...new Uint8Array(options.user.id as ArrayBuffer)]).toEqual([7, 7]);
		expect(options.user.name).toBe("owner@example.com");
		expect(options.excludeCredentials?.map((credential) => [...new Uint8Array(credential.id as ArrayBuffer)])).toEqual([
			[3],
		]);
	});

	it("refuses options without a challenge", () => {
		expect(() => passkeyRequestOptions({})).toThrow("The server sent no passkey challenge.");
	});

	it("encodes a credential without toJSON as the server reads it", () => {
		const credential = {
			id: "cred-1",
			rawId: bytes(1, 2, 3).buffer,
			type: "public-key",
			authenticatorAttachment: "platform",
			getClientExtensionResults: () => ({}),
			response: {
				clientDataJSON: bytes(123, 125).buffer,
				authenticatorData: bytes(5).buffer,
				signature: bytes(6, 6).buffer,
				userHandle: null,
			},
		} as unknown as PublicKeyCredential;
		expect(passkeyCredentialJson(credential)).toEqual({
			id: "cred-1",
			rawId: toBase64Url(bytes(1, 2, 3)),
			type: "public-key",
			response: { clientDataJSON: toBase64Url(bytes(123, 125)), authenticatorData: "BQ", signature: "BgY" },
			clientExtensionResults: {},
			authenticatorAttachment: "platform",
		});
	});

	it("round-trips base64url", () => {
		const all = Uint8Array.from({ length: 256 }, (_, index) => index);
		expect([...fromBase64Url(toBase64Url(all))]).toEqual([...all]);
		expect(toBase64Url(all)).not.toMatch(/[+/=]/);
	});
});
