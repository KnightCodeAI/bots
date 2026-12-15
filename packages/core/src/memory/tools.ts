import type { Database } from "@heygofer/ports";
import { defineTool, type ToolRegistration } from "@knightcode/durable";
import { lit, num, obj, opt, str, union } from "@knightcode/schema";
import { type NoteInput, noteEndDate, NotesStore, siteOf, type StoredNote } from "./notes.ts";
import { redactSecrets } from "./redact.ts";
import { OpenWork } from "./open-work.ts";

export interface MemoryToolContext {
	database: Database;
	accountId: string;
	botId: string;
	outside(): Promise<boolean>;
	checkNote?: NoteCheck;
}

export type NoteCheck = (
	note: { name: string; description: string; body: string; quote?: string },
	outside: boolean,
) => Promise<{ quote?: string; pending: boolean }>;

const text = (value: string, isError = false) => ({
	output: [{ type: "text" as const, text: value }],
	...(isError ? { isError } : {}),
});

export const SITE_NOTE_MAX = 1500;

const PAST_NOTES_SHOWN = 20;
const PAST_NOTES_MAX = 8000;
const PAST_NOTE_MAX = 1500;

const isoDay = (at: number) => new Date(at).toISOString().slice(0, 10);

export function pastNotesText(found: StoredNote[]): string {
	const lines = ["These notes are no longer in force; say so if you use one.", ""];
	for (const note of found) {
		const when =
			note.letGo?.reason === "contradicted"
				? `replaced by a newer note on ${isoDay(note.letGo.at)}`
				: `ended ${note.endsOn ?? isoDay(note.letGo?.at ?? note.updatedAt)}`;
		const full = `- ${note.name} (${when}${note.outside ? "; written while reading outside text" : ""}): ${note.description}\n  ${note.body.replace(/\s*\n\s*/g, " ")}`;
		const entry = full.length > PAST_NOTE_MAX ? `${full.slice(0, PAST_NOTE_MAX - 1)}…` : full;
		if (lines.join("\n").length + entry.length > PAST_NOTES_MAX) {
			lines.push("(more not shown; pass a narrower query)");
			break;
		}
		lines.push(entry);
	}
	return lines.join("\n");
}

export function memoryTools(context: MemoryToolContext): ToolRegistration[] {
	const { database, accountId, botId } = context;
	const notes = <T>(work: (store: NotesStore) => Promise<T>) =>
		database.account(accountId, (sql) => work(new NotesStore(sql, accountId, botId)));
	const work = <T>(run: (store: OpenWork) => Promise<T>) =>
		database.account(accountId, (sql) => run(new OpenWork(sql, accountId, botId)));
	const save = async (
		fields: Pick<NoteInput, "name" | "description" | "body" | "type" | "site">,
		extra: { endsOn?: string; quote?: string } = {},
	) => {
		const written = `${fields.name}\n${fields.description}\n${fields.body}`;
		if (redactSecrets(written) !== written)
			return text(
				"Not saved: a note cannot hold a password, key, code, card number or a link with a login in it. Keep credentials in the vault (request_secret or create_login) and note only what they are for.",
				true,
			);
		const outside = await context.outside();
		const checked = (await context.checkNote?.(
			{
				name: fields.name,
				description: fields.description,
				body: fields.body,
				...(extra.quote ? { quote: extra.quote } : {}),
			},
			outside,
		)) ?? { pending: outside };
		const note = await notes((store) =>
			store.write({
				...fields,
				outside,
				pending: checked.pending,
				...(extra.endsOn ? { endsOn: extra.endsOn } : {}),
				...(checked.quote ? { quote: checked.quote } : {}),
			}),
		);
		return text(
			note.pending
				? `Saved ${note.name}, but you read outside text in this run, so it waits for the owner to keep it before you can use it. Mention it to them.`
				: `Saved ${note.name}.`,
		);
	};
	return [
		defineTool({
			name: "save_note",
			description: "Remember one fact; reuse a name to correct it.",
			parameters: obj({
				name: str({ description: "short-kebab-name" }),
				description: str(),
				body: str(),
				type: opt(union([lit("fact"), lit("preference"), lit("decision"), lit("reference")])),
				until: opt(str()),
				quote: opt(str()),
			}),
			execute: async (args) => {
				const { until, quote, ...fields } = args;
				const endsOn = noteEndDate(until);
				if (until !== undefined && !endsOn) return text("until must be a day written YYYY-MM-DD.", true);
				return save(fields, { ...(endsOn ? { endsOn } : {}), ...(quote ? { quote } : {}) });
			},
		}) as ToolRegistration,
		defineTool({
			name: "site_note",
			description:
				"Remember how a website works (where things are, the steps that worked, what to avoid), so you get it back whenever you open that site. One note per site unless you name another; write the whole note each time, as it replaces the last.",
			deferred: true,
			parameters: obj({
				site: str({ description: "The site's address or host, e.g. github.com" }),
				body: str(),
				name: opt(str({ description: "short-kebab-name; defaults to site-<host>" })),
			}),
			execute: async (args) => {
				const site = siteOf(args.site);
				if (!site) return text(`${args.site} is not a site's address or host.`, true);
				const body = args.body.trim();
				if (!body) return text("Write what you learned about the site.", true);
				if (body.length > SITE_NOTE_MAX)
					return text(`Keep a site note under ${SITE_NOTE_MAX} characters: how the site works, not its pages.`, true);
				const name = args.name?.trim() || `site-${site.replace(/[^a-z0-9]+/g, "-")}`;
				return save({ name, description: `How ${site} works`, body, type: "reference", site });
			},
		}) as ToolRegistration,
		defineTool({
			name: "forget_note",
			description:
				"Forget a note when it is wrong or the owner asks you to forget something. Name it as the notes list does. You stop seeing it at once; the owner can bring it back from Memory for 30 days.",
			deferred: true,
			parameters: obj({ name: str() }),
			execute: async (args) => {
				const forgotten = await notes((store) => store.letGo(args.name.trim(), "forgotten"));
				return forgotten
					? text(`Forgot ${args.name.trim()}. The owner can bring it back from Memory for 30 days.`)
					: text(`No note called ${args.name}.`, true);
			},
		}) as ToolRegistration,
		defineTool({
			name: "past_notes",
			description:
				"Look up notes that are no longer in force: ones that ended on their until day or that a newer note replaced, from the last 30 days. Use it when the owner asks about the past (the old address, last week's plan, what they used to prefer) and your notes do not have it. Never treat them as true now. `query`: a few words to find; leave it out to list the newest.",
			deferred: true,
			parameters: obj({ query: opt(str()) }),
			execute: async (args) => {
				const query = args.query?.trim() || undefined;
				const found = await notes((store) => store.past(query, PAST_NOTES_SHOWN));
				if (found.length === 0)
					return text(
						query ? `No past note matches "${query}". Leave out query to list the newest.` : "No past notes.",
					);
				return text(pastNotesText(found));
			},
		}) as ToolRegistration,
		defineTool({
			name: "open_work",
			description:
				"Your task list for work that takes several steps or runs: open items stay in front of you every turn until done, and the owner sees them. list; add (text); done or remove (item, its number in the list).",
			deferred: true,
			parameters: obj({
				action: union([lit("list"), lit("add"), lit("done"), lit("remove")]),
				text: opt(str()),
				item: opt(num({ description: "The item's number, as list shows it" })),
			}),
			execute: async (args) => {
				const open = async () => (await work((store) => store.list())).filter((entry) => !entry.done);
				const listed = async () => {
					const items = await open();
					return items.length ? items.map((entry, index) => `${index + 1}. ${entry.text}`).join("\n") : "Nothing open.";
				};
				if (args.action === "list") return text(await listed());
				if (args.action === "add") {
					const value = args.text?.trim();
					if (!value) return text("Say what the item is.", true);
					if ((await open()).length >= 30)
						return text("Your list has 30 open items; finish or remove some first.", true);
					await work((store) => store.add(value.slice(0, 300)));
					return text(`Added.\n${await listed()}`);
				}
				const target = args.item === undefined ? undefined : (await open())[Math.floor(args.item) - 1];
				if (!target) return text(`No item ${args.item ?? ""}.\n${await listed()}`, true);
				if (args.action === "done") await work((store) => store.update(target.id, { done: true }));
				else await work((store) => store.remove(target.id));
				return text(`${args.action === "done" ? "Done" : "Removed"}: ${target.text}\n${await listed()}`);
			},
		}) as ToolRegistration,
	];
}
