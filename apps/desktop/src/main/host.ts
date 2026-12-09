// Answers the renderer's host calls (src/shared/host-protocol.ts). The renderer is untrusted: every method name and
// parameter is checked here before anything runs, and only calls from this app's own window are answered.
import { HOST_METHODS, type HostMethod, type TicketScope } from "../shared/host-protocol.ts";
import type { ComputerLink } from "./computer-link.ts";
import type { DesktopBots } from "./desktop-bots.ts";

export interface HostDeps {
	bots: DesktopBots;
	computerLink: ComputerLink;
}

const SCOPES: readonly TicketScope[] = ["socket", "screen", "api"];
/** A provider id as the catalog names them: letters, digits and dashes. */
const PROVIDER_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

/** Runs one host call; throws on a method or parameter the protocol does not allow. */
export async function handleHost(method: unknown, params: unknown, { bots, computerLink }: HostDeps): Promise<unknown> {
	if (typeof method !== "string" || !HOST_METHODS.includes(method as HostMethod)) throw new Error("Unknown host method");
	const input = (typeof params === "object" && params !== null ? params : {}) as Record<string, unknown>;
	switch (method as HostMethod) {
		case "bots/status":
			return bots.status();
		case "bots/signIn":
			return bots.signIn();
		case "bots/signOut":
			bots.signOut();
			return {};
		case "bots/ticket": {
			const scope = input.scope as TicketScope;
			if (!SCOPES.includes(scope)) throw new Error("Unknown ticket scope");
			return bots.ticket(scope);
		}
		case "bots/connectProvider": {
			const provider = input.provider;
			if (typeof provider !== "string" || !PROVIDER_ID.test(provider)) throw new Error("Unknown provider");
			await bots.connectProvider(provider);
			return {};
		}
		case "bots/computer":
			return { enabled: computerLink.enabled };
		case "bots/setComputer":
			if (input.enabled !== true) {
				computerLink.disable();
				return { enabled: false };
			}
			// Turning it on asks the user in a native dialog first (ComputerLink.enable).
			return { enabled: computerLink.enabled || (await computerLink.enable()) };
	}
}
