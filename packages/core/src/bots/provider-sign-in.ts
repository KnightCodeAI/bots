import type { AuthInteraction, AuthPrompt } from "@knightcode/ai";
import type { SignInState } from "@heygofer/protocol";

const WEB_SIGN_INS = new Set(["anthropic", "openai-codex", "github-copilot", "xai", "kimi-coding", "meta", "radius"]);
const SIGN_IN_TIMEOUT_MS = 10 * 60_000;
const FIRST_STEP_TIMEOUT_MS = 20_000;

export const hasWebSignIn = (provider: string) => WEB_SIGN_INS.has(provider);

const isHttps = (url: string) => {
	try {
		return new URL(url).protocol === "https:";
	} catch {
		return false;
	}
};

interface Attempt {
	provider: string;
	state: SignInState;
	stop: AbortController;
	answer?: (value: string) => void;
	stepped: () => void;
}

export class SignIns {
	readonly #attempts = new Map<string, Attempt>();
	readonly #onChange: (provider: string, state: SignInState) => void;

	constructor(onChange: (provider: string, state: SignInState) => void = () => undefined) {
		this.#onChange = onChange;
	}

	async begin(provider: string, login: (interaction: AuthInteraction) => Promise<unknown>): Promise<SignInState> {
		this.cancel(provider);
		const attempt: Attempt = {
			provider,
			state: { status: "waiting" },
			stop: new AbortController(),
			stepped: () => undefined,
		};
		this.#attempts.set(provider, attempt);
		this.#onChange(provider, attempt.state);
		const first = new Promise<void>((resolve) => {
			attempt.stepped = resolve;
			setTimeout(resolve, FIRST_STEP_TIMEOUT_MS);
		});
		void login(this.#interaction(attempt)).then(
			() => this.#finish(attempt, { status: "connected" }),
			(error: unknown) =>
				this.#finish(attempt, { status: "failed", error: error instanceof Error ? error.message : String(error) }),
		);
		await first;
		return attempt.state;
	}

	read(provider: string): SignInState {
		return this.#attempts.get(provider)?.state ?? { status: "idle" };
	}

	answer(provider: string, value: string): SignInState {
		const attempt = this.#attempts.get(provider);
		if (!attempt?.answer) return this.read(provider);
		attempt.answer(value);
		attempt.answer = undefined;
		const { question, ...state } = attempt.state;
		attempt.state = { ...state, needsCode: false };
		this.#onChange(provider, attempt.state);
		return attempt.state;
	}

	holds(provider: string): boolean {
		return this.#attempts.has(provider);
	}

	cancel(provider: string): void {
		const attempt = this.#attempts.get(provider);
		if (!attempt) return;
		attempt.stop.abort(new Error("Sign-in cancelled"));
		this.#attempts.delete(provider);
		this.#onChange(provider, { status: "idle" });
	}

	#finish(attempt: Attempt, state: SignInState) {
		if (this.#attempts.get(attempt.provider) !== attempt) return attempt.stepped();
		attempt.state = state;
		this.#onChange(attempt.provider, state);
		attempt.stepped();
	}

	#show(attempt: Attempt, step: Partial<SignInState>) {
		attempt.state = { ...attempt.state, ...step };
		this.#onChange(attempt.provider, attempt.state);
		attempt.stepped();
	}

	#interaction(attempt: Attempt): AuthInteraction {
		const signal = AbortSignal.any([attempt.stop.signal, AbortSignal.timeout(SIGN_IN_TIMEOUT_MS)]);
		return {
			signal,
			notify: (event) => {
				if (event.type === "auth_url" && isHttps(event.url))
					this.#show(attempt, { url: event.url, instructions: event.instructions });
				if (event.type === "device_code" && isHttps(event.verificationUri))
					this.#show(attempt, { url: event.verificationUri, code: event.userCode });
			},
			prompt: (prompt) => this.#prompt(attempt, prompt, signal),
		};
	}

	#prompt(attempt: Attempt, prompt: AuthPrompt, signal: AbortSignal): Promise<string> {
		if (prompt.type === "select") {
			const choice = prompt.options.find((option) => /device|copy code/i.test(option.label)) ?? prompt.options[0];
			return Promise.resolve(choice?.id ?? "");
		}
		if (prompt.type === "secret") return Promise.reject(new Error(`"${prompt.message}" cannot be answered here`));
		return new Promise((resolve, reject) => {
			attempt.answer = resolve;
			signal.addEventListener("abort", () => reject(signal.reason), { once: true });
			this.#show(
				attempt,
				prompt.type === "text"
					? {
							question: {
								message: prompt.message,
								...(prompt.placeholder ? { placeholder: prompt.placeholder } : {}),
							},
						}
					: { needsCode: true },
			);
		});
	}
}
