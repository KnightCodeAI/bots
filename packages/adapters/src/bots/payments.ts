import type { WriteAdapter } from "@bots/core/actions";
import {
	approvedPurchase,
	CardsUnavailable,
	challengeMatches,
	type FinanceConfig,
	nextBankDue,
	type PaymentCredential,
	type Purchase,
	purchaseCancel,
	purchaseIssued,
	revokeBanks,
	spendChallenge,
	spendCommit,
	walletCustomer,
} from "@bots/core/payments";
import type { BankData } from "@bots/core/payments";
import { type Database, jobKeys } from "@bots/ports";
import type { JobAdder } from "../providers/jobs/graphile/index.ts";
import { verifyPasskeyAssertion } from "../providers/passkey/webauthn/index.ts";
import { billingState } from "@bots/core/billing";
import {
	paymentsProviderFor,
	stripeBillingFor,
	type StripeSettings,
} from "../providers/payment-wallet/stripe/index.ts";
import { addInboxItem, type BotInboxConfig } from "./inbox.ts";

export interface BotPaymentsConfig {
	stripe: StripeSettings;
	bank?: BankData;
	appOrigin: string;
}

export async function verifySpend(
	database: Database,
	appOrigin: string,
	accountId: string,
	digest: string,
	assertion: unknown,
): Promise<boolean> {
	const passkeyId = challengeMatches(assertion, digest);
	if (!passkeyId) return false;
	const { rows } = await database.account(accountId, (sql) =>
		sql.query<{ id: string; public_key: Buffer; counter: string }>(
			"SELECT id, public_key, counter FROM passkeys WHERE id = $1",
			[passkeyId],
		),
	);
	const stored = rows[0];
	if (!stored) return false;
	const verified = await verifyPasskeyAssertion({
		assertion,
		challenge: spendChallenge(digest),
		origin: appOrigin,
		passkey: { id: stored.id, publicKey: new Uint8Array(stored.public_key), counter: Number(stored.counter) },
	});
	if (!verified) return false;
	await database.account(accountId, (sql) =>
		sql.query("UPDATE passkeys SET counter = $1 WHERE id = $2", [verified.newCounter, stored.id]),
	);
	return true;
}

export function purchaseAdapter(
	config: BotPaymentsConfig,
	inbox: BotInboxConfig,
	accountId: string,
	botId: string,
): WriteAdapter {
	const { database } = inbox;
	return {
		id: "payments.purchase",
		kind: "idempotent",
		send: async (action) => {
			const provider = paymentsProviderFor(config.stripe);
			const wallet = await database.account(accountId, (sql) => walletCustomer(sql, accountId));
			if (!provider || !wallet) return { ok: false, error: "The owner has not linked a wallet." };
			const { merchant, amount, currency, item, acceptsSharedTokens } = action.intent.args as Purchase & {
				acceptsSharedTokens: boolean;
			};
			const purchase = { merchant, amount, currency, item };
			const approvalId = action.approvalId ?? action.id;
			const held = await database.account(accountId, (sql) => spendCommit(sql, accountId, botId, purchase, approvalId));
			if (!held.ok) return { ok: false, error: `Not bought: ${held.reason}` };
			try {
				const issued = await provider.requestCredential({ ...purchase, acceptsSharedTokens, customerId: wallet });
				await database.account(accountId, (sql) => purchaseIssued(sql, held.id, issued.id));
			} catch (error) {
				await database.account(accountId, (sql) => purchaseCancel(sql, held.id));
				return {
					ok: false,
					error: error instanceof CardsUnavailable ? error.message : "The payment provider refused.",
				};
			}
			await addInboxItem(inbox, accountId, {
				kind: "review",
				botId,
				title: `Bought ${purchase.item} from ${purchase.merchant}`,
				detail: `${purchase.amount / 100} ${purchase.currency}`,
			});
			return { ok: true, confirmed: true };
		},
	};
}

export async function purchaseCredential(
	config: BotPaymentsConfig,
	database: Database,
	accountId: string,
	botId: string,
	approvalId: string,
): Promise<PaymentCredential | undefined> {
	const provider = paymentsProviderFor(config.stripe);
	if (!provider) return undefined;
	const found = await database.account(accountId, async (sql) => ({
		approved: await approvedPurchase(sql, botId, approvalId),
		wallet: await walletCustomer(sql, accountId),
	}));
	if (!found.approved || !found.wallet) return undefined;
	return provider.revealCredential({
		customerId: found.wallet,
		id: found.approved.credentialId,
		limitedTo: found.approved.purchase,
	});
}

export async function armBankRenewal(
	finance: FinanceConfig,
	jobs: Pick<JobAdder, "add" | "remove">,
	accountId: string,
	due?: number,
): Promise<void> {
	const at = due ?? (await nextBankDue(finance.database, accountId));
	if (at === undefined) return jobs.remove(jobKeys.bankRenewal(accountId));
	await jobs.add(
		"bank-renewal",
		{ accountId },
		{ jobKey: jobKeys.bankRenewal(accountId), runAt: new Date(Math.max(Date.now() + 60_000, at)) },
	);
}

export async function revokeBilling(
	database: Database,
	payments: BotPaymentsConfig,
	finance: FinanceConfig | undefined,
	accountId: string,
): Promise<{ plaid: number; stripe: number }> {
	const plaid = finance ? await revokeBanks(finance, accountId) : 0;
	const customers = await database.account(accountId, async (sql) => [
		(await billingState(sql, accountId)).stripeCustomer,
		await walletCustomer(sql, accountId),
	]);
	const unique = [...new Set(customers.filter((customer): customer is string => customer !== undefined))];
	if (unique.length === 0) return { plaid, stripe: 0 };
	const stripe = stripeBillingFor(payments.stripe);
	if (!stripe) throw new Error("Stripe customers cannot be removed without its key; deletion stopped");
	for (const customer of unique)
		if (!(await stripe.deleteCustomer(customer)))
			throw new Error(`Stripe did not remove ${customer}; deletion stopped`);
	return { plaid, stripe: unique.length };
}
