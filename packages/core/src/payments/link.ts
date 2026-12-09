export interface Purchase {
	merchant: string;
	amount: number;
	currency: string;
	item: string;
}

export type PaymentCredential =
	| { kind: "shared_token"; token: string; limitedTo: Purchase }
	| { kind: "card"; number: string; expMonth: number; expYear: number; cvc: string; limitedTo: Purchase };

export interface PaymentsProvider {
	linkWallet(input: { accountId: string; returnUrl: string }): Promise<{ url: string; customerId: string }>;
	requestCredential(input: Purchase & { customerId: string; acceptsSharedTokens: boolean }): Promise<{ id: string }>;
	revealCredential(input: { customerId: string; id: string; limitedTo: Purchase }): Promise<PaymentCredential>;
}

export class CardsUnavailable extends Error {
	constructor(message = "Agent payments are not available yet: they need Stripe's agent payments access.") {
		super(message);
		this.name = "CardsUnavailable";
	}
}

export const paymentsAvailable = (countries: string | undefined, country: string | undefined) =>
	!!country &&
	(countries ?? "US")
		.split(",")
		.map((code) => code.trim().toUpperCase())
		.includes(country.toUpperCase());
