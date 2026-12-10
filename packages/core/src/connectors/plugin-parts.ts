// What connecting an app or plugin adds besides the connection: the app's own skills, and a plugin's commands, skills
// and helper roles read from its marketplace.
import type { CatalogEntry, SkillFileUpload } from "@bots/protocol";
import { readDoc, updateDoc } from "../account/docs.ts";
import { SkillLibrary } from "../skills/library.ts";
import type { ConnectorsConfig } from "./account.ts";
import { fetchPluginPart, fetchPluginSkillFiles, pluginParts } from "./plugin-index.ts";

/** A role a bot can give a helper: when to use it and the instructions the helper follows; from a plugin's agent file. */
export interface HelperPreset {
	name: string;
	description: string;
	instructions: string;
	/** The plugin it came with. */
	appId: string;
}

export const HELPER_PRESETS = "helper-presets";
const HELPER_PRESETS_MAX = 100;
const PLUGIN_TEXT_MAX = 40_000;
const PLUGIN_SKILL_FILES_MAX = 200;

/** The skills written for an app, added once each when the owner asks for them. */
export async function addAppSkills(
	config: ConnectorsConfig,
	accountId: string,
	entry: CatalogEntry,
	wanted: boolean,
): Promise<void> {
	if (!wanted || entry.skills.length === 0) return;
	await config.database.account(accountId, async (sql) => {
		const library = new SkillLibrary(sql, accountId);
		const existing = (await library.list({ scope: "app" })).filter((skill) => skill.appId === entry.id);
		for (const skill of entry.skills)
			if (!existing.some((have) => have.name === skill.name))
				await library.add({
					name: skill.name,
					description: skill.description,
					content: skill.description,
					scope: "app",
					appId: entry.id,
				});
	});
}

/**
 * A connected plugin's own files, read from its marketplace: command files and skills become skills the owner runs
 * with "/", agent files become helper presets. False when the plugin has none. The files are read before the
 * transaction that stores them, so no request holds a pooled connection.
 */
export async function addPluginParts(config: ConnectorsConfig, accountId: string, appId: string): Promise<boolean> {
	const plugin = await config.database.account(accountId, (sql) => pluginParts(sql, appId));
	if (!plugin || plugin.parts.length === 0) return false;
	const fetcher = config.transport ? (url: string) => config.transport!(new URL(url), {}) : undefined;
	const read: { kind: string; name: string; description: string; content: string; uploads?: SkillFileUpload[] }[] = [];
	// Each file read is a request: one connect brings at most this many skill files.
	let budget = PLUGIN_SKILL_FILES_MAX;
	for (const part of plugin.parts) {
		const file = await fetchPluginPart(plugin.repo, part, fetcher).catch(() => undefined);
		if (!file?.content) continue;
		const brought =
			part.kind !== "agent" && part.files?.length
				? await fetchPluginSkillFiles(plugin.repo, part, budget, fetcher).catch(() => undefined)
				: undefined;
		budget -= brought?.uploads.length ?? 0;
		read.push({
			kind: part.kind,
			name: file.name,
			description: file.description,
			content: file.content.slice(0, PLUGIN_TEXT_MAX),
			...(brought ? { uploads: brought.uploads } : {}),
		});
	}
	await config.database.account(accountId, async (sql) => {
		const library = new SkillLibrary(sql, accountId);
		const mine = (await library.list({ scope: "app" })).filter((skill) => skill.appId === appId);
		const presets = (await readDoc(sql, accountId, HELPER_PRESETS, () => [] as HelperPreset[])).filter(
			(preset) => preset.appId !== appId,
		);
		for (const file of read) {
			if (file.kind === "agent") {
				presets.push({ name: file.name, description: file.description, instructions: file.content, appId });
				continue;
			}
			const description = file.description || (file.kind === "command" ? `The /${file.name} command` : "");
			const old = mine.find((skill) => skill.name === file.name);
			const skill = old
				? await library.update(old.id, { description, content: file.content })
				: await library.add({ name: file.name, description, content: file.content, scope: "app", appId });
			// Files that do not fit a skill's limits are left behind; the skill's steps still arrive.
			if (file.uploads || old?.files?.length)
				await library
					.replaceFiles(skill.id, file.uploads ?? [])
					.catch((error: unknown) =>
						console.warn("plugin skill files", appId, file.name, error instanceof Error ? error.message : error),
					);
		}
		await updateDoc(
			sql,
			accountId,
			HELPER_PRESETS,
			() => [] as HelperPreset[],
			() => presets.slice(0, HELPER_PRESETS_MAX),
		);
	});
	return true;
}
