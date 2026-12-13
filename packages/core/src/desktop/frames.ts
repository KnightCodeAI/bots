export const OFFLINE =
	"The owner's computer is offline: the KnightCode desktop app is closed, the computer is asleep, or the owner has not let bots use it.";

export const LOCAL_OFFLINE =
	"Your computer is not reachable: open the KnightCode desktop app on the computer that runs this model, signed in to this account.";

export type DesktopFrame =
	| { kind: "auth"; ticket: string; tls?: boolean }
	| { kind: "exec"; id: string; botId: string; session: string; command: string }
	| { kind: "exec-result"; id: string; output?: string; exitCode?: number; refused?: boolean; error?: string }
	| { kind: "proxy-open"; id: string; host: string; port: number; tls?: boolean }
	| { kind: "proxy-data"; id: string; data: string }
	| { kind: "proxy-close"; id: string; reason?: string };

export type ExecResult = { ok: true; output: string; exitCode: number } | { ok: false; error: string };
