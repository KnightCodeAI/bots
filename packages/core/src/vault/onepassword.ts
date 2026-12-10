export type FillStatus = "approved" | "denied" | "pending" | "unavailable";

export interface OnePasswordProvider {
	connected(accountId: string): Promise<boolean>;
	requestFill(input: {
		accountId: string;
		origin: string;
		field: "username" | "password";
		botName: string;
	}): Promise<FillStatus>;
}

export class FakeOnePassword implements OnePasswordProvider {
	readonly requests: { origin: string; field: string }[] = [];
	readonly #answers: Record<string, FillStatus>;
	readonly #connected: Set<string>;

	constructor(answers: Record<string, FillStatus> = {}, connected: string[] = []) {
		this.#answers = answers;
		this.#connected = new Set(connected);
	}

	async connected(accountId: string) {
		return this.#connected.has(accountId);
	}

	async requestFill(input: { accountId: string; origin: string; field: "username" | "password" }) {
		if (!this.#connected.has(input.accountId)) return "unavailable";
		this.requests.push({ origin: input.origin, field: input.field });
		return this.#answers[input.origin] ?? "pending";
	}
}

export class UnsetOnePassword implements OnePasswordProvider {
	async connected() {
		return false;
	}
	async requestFill(): Promise<FillStatus> {
		return "unavailable";
	}
}

export function onePasswordFor(env: { ONEPASSWORD_AGENT_SIGNIN?: string }): OnePasswordProvider {
	if (env.ONEPASSWORD_AGENT_SIGNIN === "on")
		throw new Error("1Password's agent sign-in route is not built yet; settle the integration first");
	return new UnsetOnePassword();
}
