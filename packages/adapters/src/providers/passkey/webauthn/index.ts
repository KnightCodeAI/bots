import {
	generateAuthenticationOptions,
	generateRegistrationOptions,
	verifyAuthenticationResponse,
	verifyRegistrationResponse,
} from "@simplewebauthn/server";

const RP_NAME = "KnightCode Bots";

type AuthenticationJSON = Parameters<typeof verifyAuthenticationResponse>[0]["response"];
type RegistrationJSON = Parameters<typeof verifyRegistrationResponse>[0]["response"];
type Transport = "ble" | "cable" | "hybrid" | "internal" | "nfc" | "smart-card" | "usb";

export async function registrationOptions(input: {
	origin: string;
	accountId: string;
	existing: { id: string; transports?: string[] }[];
}): Promise<{ challenge: string } & Record<string, unknown>> {
	return generateRegistrationOptions({
		rpName: RP_NAME,
		rpID: new URL(input.origin).hostname,
		userName: input.accountId,
		userID: new TextEncoder().encode(input.accountId),
		attestationType: "none",
		excludeCredentials: input.existing.map((key) => ({
			id: key.id,
			...(key.transports ? { transports: key.transports as Transport[] } : {}),
		})),
		authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
	}) as unknown as Promise<{ challenge: string } & Record<string, unknown>>;
}

export async function authenticationOptions(origin: string): Promise<{ challenge: string } & Record<string, unknown>> {
	return generateAuthenticationOptions({
		rpID: new URL(origin).hostname,
		userVerification: "preferred",
	}) as unknown as Promise<{ challenge: string } & Record<string, unknown>>;
}

export async function verifyRegistration(input: {
	response: unknown;
	challenge: string;
	origin: string;
}): Promise<{ id: string; publicKey: Uint8Array; counter: number; transports: string[] } | undefined> {
	try {
		const result = await verifyRegistrationResponse({
			response: input.response as RegistrationJSON,
			expectedChallenge: input.challenge,
			expectedOrigin: input.origin,
			expectedRPID: new URL(input.origin).hostname,
		});
		if (!result.verified) return undefined;
		const { credential } = result.registrationInfo;
		return {
			id: credential.id,
			publicKey: credential.publicKey,
			counter: credential.counter,
			transports: credential.transports ?? [],
		};
	} catch {
		return undefined;
	}
}

export async function verifyPasskeyAssertion(input: {
	assertion: unknown;
	challenge: string;
	origin: string;
	passkey: { id: string; publicKey: Uint8Array; counter: number };
}): Promise<{ newCounter: number } | undefined> {
	try {
		const result = await verifyAuthenticationResponse({
			response: input.assertion as AuthenticationJSON,
			expectedChallenge: input.challenge,
			expectedOrigin: input.origin,
			expectedRPID: new URL(input.origin).hostname,
			credential: {
				id: input.passkey.id,
				publicKey: new Uint8Array(input.passkey.publicKey),
				counter: input.passkey.counter,
			},
			requireUserVerification: true,
		});
		return result.verified ? { newCounter: result.authenticationInfo.newCounter } : undefined;
	} catch {
		return undefined;
	}
}
