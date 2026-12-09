export type RelayResult =
	{ ok: true; assertion: unknown } | { ok: false; reason: "unavailable" | "cancelled" | "failed" };

export interface PasskeyRelay {
	available: boolean;
	authenticate(options: unknown): Promise<RelayResult>;
}

export function createPasskeyRelay(
	platform: NodeJS.Platform,
	deps: { authenticate(options: unknown): Promise<unknown>; macEntitlement?: boolean },
): PasskeyRelay {
	const available = platform === "win32" || (platform === "darwin" && deps.macEntitlement === true);
	return {
		available,
		async authenticate(options) {
			if (!available) return { ok: false, reason: "unavailable" };
			try {
				return { ok: true, assertion: await deps.authenticate(options) };
			} catch (error) {
				return {
					ok: false,
					reason:
						error instanceof Error && /cancel|abort|NotAllowed/i.test(`${error.name} ${error.message}`)
							? "cancelled"
							: "failed",
				};
			}
		},
	};
}
