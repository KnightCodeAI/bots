import { passkeyCredentialJson } from "./passkey.ts";
import type { Approval } from "@heygofer/protocol";

export type ApprovalDecision = "allow" | "always" | "deny";

export function approvalDecisions(approval: Approval): ApprovalDecision[] {
	const kind = approval.why?.kind;
	return approval.action.spend ||
		kind === "spend" ||
		kind === "always" ||
		kind === "list" ||
		kind === "tell" ||
		kind === "outside"
		? ["deny", "allow"]
		: ["deny", "always", "allow"];
}

export interface CredentialsLike {
	get(options: CredentialRequestOptions): Promise<unknown>;
}

export function confirmSpend(
	approval: Approval,
	credentials: CredentialsLike | undefined = globalThis.navigator?.credentials,
): Promise<unknown | undefined> {
	return confirmWithPasskey(approval.digest, credentials);
}

export async function confirmWithPasskey(
	challenge: string,
	credentials: CredentialsLike | undefined = globalThis.navigator?.credentials,
): Promise<unknown | undefined> {
	if (!credentials) return undefined;
	try {
		const credential = (await credentials.get({
			publicKey: {
				challenge: new TextEncoder().encode(challenge),
				userVerification: "required",
				timeout: 60_000,
			},
		})) as PublicKeyCredential | null;
		return credential ? passkeyCredentialJson(credential) : undefined;
	} catch {
		return undefined;
	}
}
