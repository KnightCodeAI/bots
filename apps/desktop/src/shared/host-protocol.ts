export type TicketScope = "socket" | "screen" | "api";

export interface SignInQuestion {
	message: string;
	placeholder?: string;
}

export interface HostStatus {
	signedIn: boolean;
	accountId?: string;
	origin: string;
}

export interface HostMethods {
	"bots/status": { params: Record<string, never>; result: HostStatus };
	"bots/signIn": { params: Record<string, never>; result: HostStatus };
	"bots/signOut": { params: Record<string, never>; result: Record<string, never> };
	"bots/ticket": { params: { scope: TicketScope }; result: { ticket: string; expiresAt: number } };
	"bots/connectProvider": { params: { provider: string }; result: { question?: SignInQuestion } };
	"bots/answerProvider": { params: { provider: string; value: string }; result: { question?: SignInQuestion } };
	"bots/providerEnded": { params: { provider: string }; result: Record<string, never> };
	"bots/cancelProvider": { params: { provider: string }; result: Record<string, never> };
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
	"bots/answerProvider",
	"bots/providerEnded",
	"bots/cancelProvider",
	"bots/computer",
	"bots/setComputer",
];

export const HOST_CHANNEL = "bots-host";

export interface Host {
	call<M extends HostMethod>(method: M, params: HostMethods[M]["params"]): Promise<HostMethods[M]["result"]>;
}
