import { readDoc, updateDoc } from "../account/docs.ts";
import type { Skill, SkillFile, SkillFileUpload, SkillRevision, SkillScope } from "@heygofer/protocol";
import type { Sql } from "@heygofer/ports";
import { SKILL_BYTES_MAX, SKILL_FILE_MAX, SKILL_FILES_MAX, skillFilePath, uploadBytes } from "./files.ts";

export function sameSkillName(a: string, b: string): boolean {
	const key = (name: string) => name.trim().normalize("NFC").toLowerCase();
	return key(a) === key(b);
}

export interface SkillInput {
	name: string;
	description: string;
	content: string;
	scope: SkillScope;
	botId?: string;
	appId?: string;
	files?: SkillFileUpload[];
	ownerOnly?: boolean;
}

export class SkillError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "SkillError";
	}
}

type Row = {
	id: string;
	name: string;
	description: string;
	content: string;
	scope: SkillScope;
	bot_id: string | null;
	app_id: string | null;
	owner_edited: boolean;
	owner_only: boolean;
	updated_at: string;
};

const toSkill = (row: Row, files: SkillFile[] = []): Skill => ({
	id: row.id,
	name: row.name,
	description: row.description,
	content: row.content,
	scope: row.scope,
	...(row.bot_id ? { botId: row.bot_id } : {}),
	...(row.app_id ? { appId: row.app_id } : {}),
	...(files.length ? { files } : {}),
	...(row.owner_edited ? { ownerEdited: true } : {}),
	...(row.owner_only ? { ownerOnly: true } : {}),
	updatedAt: Number(row.updated_at),
});

const SKILL_USE = "skill-use";
const SKILL_USES = "skill-uses";
const USE_EVERY_MS = 24 * 60 * 60 * 1000;
const withUse = (skill: Skill, used: Record<string, number>, uses: Record<string, number>): Skill => ({
	...skill,
	...(used[skill.id] ? { usedAt: used[skill.id]! } : {}),
	...(uses[skill.id] ? { uses: uses[skill.id]! } : {}),
});

const refuse = <T>(work: () => T): T => {
	try {
		return work();
	} catch (error) {
		throw new SkillError(error instanceof Error ? error.message : String(error));
	}
};

export function checkUploads(files: readonly SkillFileUpload[]): { path: string; body: Uint8Array }[] {
	return refuse(() => {
		const out = new Map<string, Uint8Array>();
		for (const file of files) out.set(skillFilePath(file.path), uploadBytes(file));
		if (out.size > SKILL_FILES_MAX) throw new Error(`A skill holds at most ${SKILL_FILES_MAX} files.`);
		let total = 0;
		for (const [path, body] of out) {
			if (body.byteLength > SKILL_FILE_MAX) throw new Error(`"${path}" is larger than a skill file may be (1 MB).`);
			total += body.byteLength;
		}
		if (total > SKILL_BYTES_MAX) throw new Error("A skill's files are at most 10 MB together.");
		return [...out].map(([path, body]) => ({ path, body }));
	});
}

export interface DroppedFile {
	path: string;
	reason: string;
}

export function keepableUploads(files: readonly SkillFileUpload[]): {
	kept: SkillFileUpload[];
	dropped: DroppedFile[];
} {
	const valid = new Map<string, { file: SkillFileUpload; size: number }>();
	const dropped: DroppedFile[] = [];
	const drop = (path: string, error: unknown) =>
		dropped.push({ path, reason: error instanceof Error ? error.message : String(error) });
	for (const file of files) {
		try {
			const path = skillFilePath(file.path);
			const size = uploadBytes(file).byteLength;
			if (size > SKILL_FILE_MAX) throw new Error(`"${path}" is larger than a skill file may be (1 MB).`);
			valid.set(path, { file: { ...file, path }, size });
		} catch (error) {
			drop(file.path, error);
		}
	}
	const kept: SkillFileUpload[] = [];
	let total = 0;
	for (const { file, size } of valid.values()) {
		if (kept.length >= SKILL_FILES_MAX) drop(file.path, new Error(`A skill holds at most ${SKILL_FILES_MAX} files.`));
		else if (total + size > SKILL_BYTES_MAX) drop(file.path, new Error("A skill's files are at most 10 MB together."));
		else {
			kept.push(file);
			total += size;
		}
	}
	return { kept, dropped };
}

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim().slice(0, 300);

const megabytes = (bytes: number) =>
	bytes >= 1024 * 1024
		? `${(bytes / (1024 * 1024)).toFixed(bytes % (1024 * 1024) ? 1 : 0)} MB`
		: `${Math.ceil(bytes / 1024)} KB`;

async function listFiles(sql: Sql, skillId: string): Promise<SkillFile[]> {
	const { rows } = await sql.query<{ path: string; size: number }>(
		"SELECT path, size FROM skill_files WHERE skill_id = $1 ORDER BY path",
		[skillId],
	);
	return rows.map((row) => ({ path: row.path, size: row.size }));
}

async function putFile(
	sql: Sql,
	accountId: string,
	skillId: string,
	path: string,
	body: Uint8Array,
): Promise<SkillFile> {
	const clean = refuse(() => skillFilePath(path));
	if (body.byteLength > SKILL_FILE_MAX)
		throw new SkillError(
			`"${clean}" is ${megabytes(body.byteLength)}; a skill file is at most ${megabytes(SKILL_FILE_MAX)}.`,
		);
	const others = (await listFiles(sql, skillId)).filter((file) => file.path !== clean);
	if (others.some((file) => file.path.startsWith(`${clean}/`) || clean.startsWith(`${file.path}/`)))
		throw new SkillError(`"${clean}" clashes with a folder or file of the same name.`);
	if (others.length >= SKILL_FILES_MAX) throw new SkillError(`A skill holds at most ${SKILL_FILES_MAX} files.`);
	const total = others.reduce((sum, file) => sum + file.size, 0) + body.byteLength;
	if (total > SKILL_BYTES_MAX)
		throw new SkillError(`A skill's files are at most ${megabytes(SKILL_BYTES_MAX)} together.`);
	await sql.query(
		"INSERT INTO skill_files (account_id, skill_id, path, body, size) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (skill_id, path) DO UPDATE SET body = excluded.body, size = excluded.size",
		[accountId, skillId, clean, body, body.byteLength],
	);
	return { path: clean, size: body.byteLength };
}

const touch = (sql: Sql, id: string) => sql.query("UPDATE skills SET updated_at = $1 WHERE id = $2", [Date.now(), id]);

export const SKILL_REVISIONS_KEPT = 20;

export class SkillLibrary {
	readonly #sql: Sql;
	readonly #accountId: string;

	constructor(sql: Sql, accountId: string) {
		this.#sql = sql;
		this.#accountId = accountId;
	}

	async add(input: SkillInput): Promise<Skill> {
		if (input.scope === "bot" && !input.botId) throw new SkillError("a bot skill needs its bot");
		const name = input.name.trim();
		if (!name) throw new SkillError("a skill needs a name");
		const files = checkUploads(input.files ?? []);
		const id = `skill_${crypto.randomUUID()}`;
		await this.#sql.query(
			"INSERT INTO skills (id, account_id, name, description, content, scope, bot_id, app_id, updated_at, owner_only) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)",
			[
				id,
				this.#accountId,
				name.slice(0, 80),
				oneLine(input.description),
				input.content.slice(0, 50_000),
				input.scope,
				input.scope === "bot" ? input.botId! : null,
				input.appId ?? null,
				Date.now(),
				input.ownerOnly === true,
			],
		);
		for (const file of files) await putFile(this.#sql, this.#accountId, id, file.path, file.body);
		return (await this.get(id))!;
	}

	async get(id: string): Promise<Skill | undefined> {
		const { rows } = await this.#sql.query<Row>("SELECT * FROM skills WHERE id = $1", [id]);
		return rows[0] && withUse(toSkill(rows[0], await listFiles(this.#sql, id)), await this.#used(), await this.#uses());
	}

	#used(): Promise<Record<string, number>> {
		return readDoc(this.#sql, this.#accountId, SKILL_USE, () => ({}) as Record<string, number>);
	}

	#uses(): Promise<Record<string, number>> {
		return readDoc(this.#sql, this.#accountId, SKILL_USES, () => ({}) as Record<string, number>);
	}

	async markUsed(id: string, now = Date.now()): Promise<void> {
		await updateDoc(
			this.#sql,
			this.#accountId,
			SKILL_USES,
			() => ({}) as Record<string, number>,
			(uses) => {
				uses[id] = (uses[id] ?? 0) + 1;
			},
		);
		if (now - ((await this.#used())[id] ?? 0) < USE_EVERY_MS) return;
		await updateDoc(
			this.#sql,
			this.#accountId,
			SKILL_USE,
			() => ({}) as Record<string, number>,
			(used) => {
				used[id] = now;
			},
		);
	}

	async list(filter: { scope?: SkillScope; botId?: string; q?: string } = {}): Promise<Skill[]> {
		const { rows: fileRows } = await this.#sql.query<{ skill_id: string; path: string; size: number }>(
			"SELECT skill_id, path, size FROM skill_files ORDER BY path",
		);
		const files = new Map<string, SkillFile[]>();
		for (const row of fileRows)
			files.set(row.skill_id, [...(files.get(row.skill_id) ?? []), { path: row.path, size: row.size }]);
		const { rows } = await this.#sql.query<Row>("SELECT * FROM skills ORDER BY name");
		const q = filter.q?.normalize("NFC").toLowerCase();
		const used = await this.#used();
		const uses = await this.#uses();
		return rows
			.map((row) => withUse(toSkill(row, files.get(row.id)), used, uses))
			.filter(
				(skill) =>
					(!filter.scope || skill.scope === filter.scope) &&
					(skill.scope !== "bot" || !filter.botId || skill.botId === filter.botId) &&
					(!q ||
						skill.name.normalize("NFC").toLowerCase().includes(q) ||
						skill.description.normalize("NFC").toLowerCase().includes(q)),
			);
	}

	async update(
		id: string,
		patch: Partial<Pick<SkillInput, "name" | "description" | "content" | "ownerOnly">>,
		by?: string,
	): Promise<Skill> {
		const current = await this.get(id);
		if (!current) throw new SkillError("no such skill");
		const next = {
			name: (patch.name ?? current.name).trim().slice(0, 80),
			description: oneLine(patch.description ?? current.description),
			content: (patch.content ?? current.content).slice(0, 50_000),
		};
		if (next.name !== current.name || next.description !== current.description || next.content !== current.content)
			await this.#keepRevision(current, by);
		await this.#sql.query(
			"UPDATE skills SET name = $1, description = $2, content = $3, updated_at = $4, owner_only = $6 WHERE id = $5",
			[
				(patch.name ?? current.name).trim().slice(0, 80),
				oneLine(patch.description ?? current.description),
				(patch.content ?? current.content).slice(0, 50_000),
				Date.now(),
				id,
				patch.ownerOnly ?? current.ownerOnly === true,
			],
		);
		return (await this.get(id))!;
	}

	async #keepRevision(current: Skill, by: string | undefined, now = Date.now()): Promise<void> {
		const { rows } = await this.#sql.query<{ version: number | null }>(
			"SELECT max(version) AS version FROM skill_revisions WHERE skill_id = $1",
			[current.id],
		);
		const version = (rows[0]?.version ?? 0) + 1;
		await this.#sql.query(
			`INSERT INTO skill_revisions (account_id, skill_id, version, name, description, content, written_at, replaced_at, replaced_by)
			 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
			[
				this.#accountId,
				current.id,
				version,
				current.name,
				current.description,
				current.content,
				current.updatedAt,
				now,
				by ?? null,
			],
		);
		await this.#sql.query("DELETE FROM skill_revisions WHERE skill_id = $1 AND version <= $2", [
			current.id,
			version - SKILL_REVISIONS_KEPT,
		]);
	}

	async revisions(id: string): Promise<SkillRevision[]> {
		const { rows } = await this.#sql.query<{
			version: number;
			name: string;
			description: string;
			content: string;
			written_at: string;
			replaced_at: string;
			replaced_by: string | null;
		}>(
			"SELECT version, name, description, content, written_at, replaced_at, replaced_by FROM skill_revisions WHERE skill_id = $1 ORDER BY version DESC",
			[id],
		);
		return rows.map((row) => ({
			version: Number(row.version),
			name: row.name,
			description: row.description,
			content: row.content,
			writtenAt: Number(row.written_at),
			replacedAt: Number(row.replaced_at),
			...(row.replaced_by ? { replacedBy: row.replaced_by } : {}),
		}));
	}

	async restore(id: string, version: number, by?: string): Promise<Skill> {
		const revision = (await this.revisions(id)).find((entry) => entry.version === version);
		if (!revision) throw new SkillError("no such version of that skill");
		return this.update(id, { name: revision.name, description: revision.description, content: revision.content }, by);
	}

	async markOwnerEdited(id: string): Promise<void> {
		await this.#sql.query("UPDATE skills SET owner_edited = true WHERE id = $1 AND scope = 'bot'", [id]);
	}

	async share(id: string): Promise<Skill> {
		if (!(await this.get(id))) throw new SkillError("no such skill");
		await this.#sql.query(
			"UPDATE skills SET scope = 'user', bot_id = NULL, updated_at = $1 WHERE id = $2 AND scope = 'bot'",
			[Date.now(), id],
		);
		return (await this.get(id))!;
	}

	async delete(id: string): Promise<void> {
		await this.#sql.query("DELETE FROM skills WHERE id = $1", [id]);
	}

	async readFile(id: string, path: string): Promise<Uint8Array | undefined> {
		const clean = refuse(() => skillFilePath(path));
		const { rows } = await this.#sql.query<{ body: Uint8Array }>(
			"SELECT body FROM skill_files WHERE skill_id = $1 AND path = $2",
			[id, clean],
		);
		return rows[0]?.body;
	}

	async putFiles(id: string, uploads: readonly SkillFileUpload[]): Promise<Skill> {
		if (!(await this.get(id))) throw new SkillError("no such skill");
		for (const file of checkUploads(uploads)) await putFile(this.#sql, this.#accountId, id, file.path, file.body);
		await touch(this.#sql, id);
		return (await this.get(id))!;
	}

	async replaceFiles(id: string, uploads: readonly SkillFileUpload[]): Promise<Skill> {
		const files = checkUploads(uploads);
		await this.#sql.query("DELETE FROM skill_files WHERE skill_id = $1", [id]);
		for (const file of files) await putFile(this.#sql, this.#accountId, id, file.path, file.body);
		await touch(this.#sql, id);
		return (await this.get(id))!;
	}

	async deleteFile(id: string, path: string): Promise<Skill> {
		if (!(await this.get(id))) throw new SkillError("no such skill");
		await this.#sql.query("DELETE FROM skill_files WHERE skill_id = $1 AND path = $2", [
			id,
			refuse(() => skillFilePath(path)),
		]);
		await touch(this.#sql, id);
		return (await this.get(id))!;
	}
}
