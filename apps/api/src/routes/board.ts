import {
	BoardError,
	boardDispatch,
	boardTickets,
	commentTicket,
	createTicket,
	deleteTicket,
	dispatchReady,
	type Handover,
	isReady,
	setBoardDispatch,
	ticketPrompt,
	updateTicket,
} from "@bots/core/board";
import { ownedBot } from "@bots/core/bots";
import { appendAccountEvent } from "@bots/db";
import { type Handlers, HttpError } from "./index.ts";

const OWNER = { kind: "owner" as const };

const refused = (error: unknown): never => {
	if (error instanceof BoardError)
		throw new HttpError(error.code === "not_found" ? 404 : 400, error.code === "not_found" ? "not_found" : "invalid", error.message);
	throw error;
};

type Deps = Parameters<NonNullable<Handlers["createTicket"]>>[0];

export const BOARD_HANDLERS: Handlers = {
	getBoard: async (deps, principal) =>
		deps.database.account(principal.accountId, async (sql) => ({
			tickets: await boardTickets(sql, principal.accountId),
			dispatch: await boardDispatch(sql, principal.accountId),
		})),
	setBoardDispatch: async (deps, principal, { botIds }) => {
		await deps.database.account(principal.accountId, async (sql) => {
			for (const botId of botIds) await ownedBot(sql, botId);
			await setBoardDispatch(sql, principal.accountId, botIds);
		});
		await dispatch(deps, principal.accountId);
		return { ok: true };
	},
	createTicket: async (deps, principal, { title, description, assigneeBotId, priority, waitsOn }) => {
		const accountId = principal.accountId;
		const { ticket, ready } = await deps.database
			.account(accountId, async (sql) => {
				if (assigneeBotId) await ownedBot(sql, assigneeBotId);
				const made = await createTicket(
					sql,
					accountId,
					{ title, ...(description ? { description } : {}), ...(assigneeBotId ? { assigneeBotId } : {}), ...(priority ? { priority } : {}), ...(waitsOn ? { waitsOn } : {}) },
					OWNER,
				);
				return { ticket: made, ready: isReady(made, await boardTickets(sql, accountId)) };
			})
			.catch(refused);
		if (assigneeBotId && ready) await handOver(deps, accountId, [{ ticket, botId: assigneeBotId }]);
		await dispatch(deps, accountId);
		return ticket;
	},
	updateTicket: async (deps, principal, { id, ...patch }) => {
		const accountId = principal.accountId;
		const { ticket, assigned, ready } = await deps.database
			.account(accountId, async (sql) => {
				if (patch.assigneeBotId) await ownedBot(sql, patch.assigneeBotId);
				return updateTicket(sql, accountId, id, patch);
			})
			.catch(refused);
		await handOver(deps, accountId, [...(assigned ? [{ ticket, botId: assigned }] : []), ...ready]);
		await dispatch(deps, accountId);
		return ticket;
	},
	commentTicket: async (deps, principal, { id, text }) => {
		const ticket = await deps.database
			.account(principal.accountId, (sql) => commentTicket(sql, principal.accountId, id, text, OWNER))
			.catch(refused);
		await boardChanged(deps, principal.accountId);
		return ticket;
	},
	deleteTicket: async (deps, principal, { id }) => {
		await deps.database.account(principal.accountId, (sql) => deleteTicket(sql, principal.accountId, id)).catch(refused);
		await dispatch(deps, principal.accountId);
		return { ok: true };
	},
};

async function handOver(deps: Deps, accountId: string, handovers: readonly Handover[], from = "The owner") {
	for (const { ticket, botId } of handovers)
		await deps.tellBot(accountId, botId, ticketPrompt(ticket, from), `ticket:${ticket.id}:${ticket.updatedAt}`);
}

async function dispatch(deps: Deps, accountId: string) {
	const handed: Handover[] = await deps.database.account(accountId, (sql) => dispatchReady(sql, accountId));
	await boardChanged(deps, accountId);
	await handOver(deps, accountId, handed, "The board");
}

async function boardChanged(deps: Deps, accountId: string): Promise<void> {
	await appendAccountEvent(deps.pool, accountId, { kind: "board" }).catch((error: unknown) =>
		console.error("board event", error),
	);
}

