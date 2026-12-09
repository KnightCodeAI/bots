import { MIN_TOP_UP_CENTS, PLAN } from "@bots/core/billing";
import { CardsUnavailable, type PaymentCredential, type PaymentsProvider, type Purchase } from "@bots/core/payments";

export interface StripeSettings {
	secretKey?: string;
	apiUrl?: string;
	planPrice?: string;
	topUpProduct?: string;
	webhookSecret?: string;
	paymentsCountries?: string;
	testPayments?: boolean;
}

export function stripeSettingsFrom(env: Readonly<Record<string, string | undefined>>): StripeSettings {
	const value = (name: string) => env[name]?.trim() || undefined;
	const settings: StripeSettings = {};
	const set = (key: keyof Omit<StripeSettings, "testPayments">, name: string) => {
		const found = value(name);
		if (found) settings[key] = found;
	};
	set("secretKey", "STRIPE_SECRET_KEY");
	set("apiUrl", "STRIPE_API_URL");
	set("planPrice", "STRIPE_PLAN_PRICE");
	set("topUpProduct", "STRIPE_TOPUP_PRODUCT");
	set("webhookSecret", "STRIPE_WEBHOOK_SECRET");
	set("paymentsCountries", "PAYMENTS_COUNTRIES");
	if (env.BOTS_DEV_SEED === "1" && env.BOTS_DEV_PAYMENTS === "test") settings.testPayments = true;
	return settings;
}

export function stripeBillingFor(settings: StripeSettings): StripeBilling | undefined {
	return settings.secretKey
		? new StripeBilling({
				secretKey: settings.secretKey,
				...(settings.apiUrl ? { apiUrl: settings.apiUrl } : {}),
				...(settings.planPrice ? { planPrice: settings.planPrice } : {}),
				...(settings.topUpProduct ? { topUpProduct: settings.topUpProduct } : {}),
			})
		: undefined;
}

export function paymentsProviderFor(settings: StripeSettings): PaymentsProvider | undefined {
	if (settings.testPayments) return new TestModePayments();
	return settings.secretKey
		? new StripeLinkProvider({ secretKey: settings.secretKey, ...(settings.apiUrl ? { apiUrl: settings.apiUrl } : {}) })
		: undefined;
}

export class TopUpTooSmall extends Error {
	constructor() {
		super(`The smallest top-up is $${MIN_TOP_UP_CENTS / 100}.`);
		this.name = "TopUpTooSmall";
	}
}

export class StripeBilling {
	readonly #key: string;
	readonly #base: string;
	readonly #planPrice: string | undefined;
	readonly #topUpProduct: string | undefined;

	constructor(input: { secretKey: string; apiUrl?: string; planPrice?: string; topUpProduct?: string }) {
		this.#key = input.secretKey;
		this.#base = (input.apiUrl ?? "https://api.stripe.com").replace(/\/$/, "");
		this.#planPrice = input.planPrice;
		this.#topUpProduct = input.topUpProduct;
	}

	async #call<T>(method: "GET" | "POST", path: string, form?: Record<string, string>): Promise<T> {
		const response = await fetch(`${this.#base}${path}`, {
			method,
			headers: {
				authorization: `Bearer ${this.#key}`,
				...(form ? { "content-type": "application/x-www-form-urlencoded" } : {}),
			},
			...(form ? { body: new URLSearchParams(form) } : {}),
		});
		if (!response.ok) throw new Error(`Stripe answered ${response.status}`);
		return (await response.json()) as T;
	}

	async checkoutPlan(input: { accountId: string; returnUrl: string }): Promise<{ url: string }> {
		if (!this.#planPrice) throw new Error("billing is not set up (no plan price)");
		return this.#call<{ url: string }>("POST", "/v1/checkout/sessions", {
			mode: "subscription",
			"line_items[0][quantity]": "1",
			"line_items[0][price]": this.#planPrice,
			"subscription_data[trial_period_days]": String(PLAN.trialDays),
			"subscription_data[metadata][account]": input.accountId,
			payment_method_collection: "always",
			"metadata[account]": input.accountId,
			success_url: input.returnUrl,
			cancel_url: input.returnUrl,
		});
	}

	async checkoutTopUp(input: { accountId: string; amountCents: number; returnUrl: string }): Promise<{ url: string }> {
		if (!Number.isInteger(input.amountCents) || input.amountCents < MIN_TOP_UP_CENTS) throw new TopUpTooSmall();
		if (!this.#topUpProduct) throw new Error("billing is not set up (no top-up product)");
		const price = await this.#call<{ id: string }>("POST", "/v1/prices", {
			currency: "usd",
			product: this.#topUpProduct,
			unit_amount: String(input.amountCents),
		});
		return this.#call<{ url: string }>("POST", "/v1/checkout/sessions", {
			mode: "payment",
			"line_items[0][quantity]": "1",
			"line_items[0][price]": price.id,
			"metadata[account]": input.accountId,
			"metadata[kind]": "topup",
			"payment_intent_data[metadata][account]": input.accountId,
			success_url: input.returnUrl,
			cancel_url: input.returnUrl,
		});
	}

	async cancelAtPeriodEnd(customerId: string): Promise<void> {
		const { data } = await this.#call<{ data: { id: string; status: string }[] }>(
			"GET",
			`/v1/subscriptions?customer=${encodeURIComponent(customerId)}&status=all&limit=100`,
		);
		for (const subscription of data)
			if (["trialing", "active", "past_due"].includes(subscription.status))
				await this.#call("POST", `/v1/subscriptions/${encodeURIComponent(subscription.id)}`, {
					cancel_at_period_end: "true",
				});
	}

	async deleteCustomer(id: string): Promise<boolean> {
		const response = await fetch(`${this.#base}/v1/customers/${encodeURIComponent(id)}`, {
			method: "DELETE",
			headers: { authorization: `Bearer ${this.#key}` },
		});
		return response.ok || response.status === 404;
	}

	/**
	 * The actual fee Stripe took on a payment, in the payment's cents. Stripe reports it in the account's settlement
	 * currency; when that differs (an account settling in AED), the transaction's exchange rate converts it back.
	 */
	async fee(paymentIntentId: string): Promise<number> {
		const intent = await this.#call<{
			latest_charge?: { balance_transaction?: { fee?: number; exchange_rate?: number | null } };
		}>("GET", `/v1/payment_intents/${encodeURIComponent(paymentIntentId)}?expand[]=latest_charge.balance_transaction`);
		const transaction = intent.latest_charge?.balance_transaction;
		if (typeof transaction?.fee !== "number") throw new Error("Stripe reported no fee for this payment yet");
		return Math.round(transaction.fee / (transaction.exchange_rate || 1));
	}
}

export class StripeLinkProvider implements PaymentsProvider {
	readonly #key: string;
	readonly #base: string;

	constructor(input: { secretKey: string; apiUrl?: string }) {
		this.#key = input.secretKey;
		this.#base = (input.apiUrl ?? "https://api.stripe.com").replace(/\/$/, "");
	}

	async #post<T>(path: string, form: Record<string, string>): Promise<T> {
		const response = await fetch(`${this.#base}${path}`, {
			method: "POST",
			headers: { authorization: `Bearer ${this.#key}`, "content-type": "application/x-www-form-urlencoded" },
			body: new URLSearchParams(form),
		});
		if (!response.ok) throw new Error(`Stripe answered ${response.status}`);
		return (await response.json()) as T;
	}

	async linkWallet(input: { accountId: string; returnUrl: string }) {
		const customer = await this.#post<{ id: string }>("/v1/customers", { "metadata[account]": input.accountId });
		const session = await this.#post<{ url: string }>("/v1/checkout/sessions", {
			mode: "setup",
			customer: customer.id,
			currency: "usd",
			"metadata[account]": input.accountId,
			success_url: input.returnUrl,
			cancel_url: input.returnUrl,
		});
		return { url: session.url, customerId: customer.id };
	}

	async requestCredential(
		_input: Purchase & { customerId: string; acceptsSharedTokens: boolean },
	): Promise<{ id: string }> {
		throw new CardsUnavailable();
	}

	async revealCredential(_input: { customerId: string; id: string; limitedTo: Purchase }): Promise<PaymentCredential> {
		throw new CardsUnavailable();
	}
}

export class TestModePayments implements PaymentsProvider {
	async linkWallet(input: { accountId: string; returnUrl: string }) {
		return { url: `${input.returnUrl}?wallet=linked`, customerId: `cus_test_${input.accountId}` };
	}

	async requestCredential(
		_input: Purchase & { customerId: string; acceptsSharedTokens: boolean },
	): Promise<{ id: string }> {
		return { id: `tc_${crypto.randomUUID()}` };
	}

	async revealCredential(input: { customerId: string; id: string; limitedTo: Purchase }): Promise<PaymentCredential> {
		return {
			kind: "card",
			number: "4242424242424242",
			expMonth: 12,
			expYear: new Date().getUTCFullYear() + 2,
			cvc: "123",
			limitedTo: input.limitedTo,
		};
	}
}
