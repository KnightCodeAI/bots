// What the sandboxed renderer may ask the main process for, and nothing else. The preload exposes exactly these
// methods; the main process checks every method name and parameter before acting (the renderer is untrusted).

export type TicketScope = "socket" | "screen" | "api";

export interface HostStatus {
	signedIn: boolean;
	accountId?: string;
	/** The service's origin, or "fake" for the in-memory development backend. */
	origin: string;
}

export interface HostMethods {
	/** Signed in or not, and where. */
	"bots/status": { params: Record<string, never>; result: HostStatus };
	/** Opens the sign-in in the system browser; resolves once its link comes back. */
	"bots/signIn": { params: Record<string, never>; result: HostStatus };
	"bots/signOut": { params: Record<string, never>; result: Record<string, never> };
	/** A short-lived ticket for one API call or one socket. */
	"bots/ticket": { params: { scope: TicketScope }; result: { ticket: string; expiresAt: number } };
	/** Connects a model provider with its own sign-in, in the browser. */
	"bots/connectProvider": { params: { provider: string }; result: Record<string, never> };
	/** "Let bots use this computer", kept and enforced here. */
	"bots/computer": { params: Record<string, never>; result: { enabled: boolean } };
	"bots/setComputer": { params: { enabled: boolean }; result: { enabled: boolean } };
}

export type HostMethod = keyof HostMethods;

export const HOST_METHODS: readonly HostMethod[] = [
	"bots/status",
	"bots/signIn",
	"bots/signOut",
	"bots/ticket",
	"bots/connectProvider",
	"bots/computer",
	"bots/setComputer",
];

/** The IPC channel every host call goes over. */
export const HOST_CHANNEL = "bots-host";

/** The renderer's view of the host, as the preload exposes it on `window.botsHost`. */
export interface Host {
	call<M extends HostMethod>(method: M, params: HostMethods[M]["params"]): Promise<HostMethods[M]["result"]>;
}
