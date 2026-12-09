import { parseRecipe, type Recipe, type SkillFileUpload } from "@bots/protocol";

export interface AccountExport {
	recipes: Recipe[];
	skills: { name: string; description: string; content: string; files?: SkillFileUpload[] }[];
	leftBehind: { chats: number; files: number; pages: number };
}

export interface ImportApi {
	importRecipe(request: {
		recipe: Recipe;
		origin: "self";
		memory: number[];
		sharedMemory: number[];
		skills: number[];
		routines: number[];
		plugins: number[];
		runSetup: boolean;
	}): Promise<unknown>;
	createSkill(request: AccountExport["skills"][number]): Promise<unknown>;
}

const indexes = (items: readonly unknown[]) => items.map((_, index) => index);

export function readAccountExport(text: string): AccountExport {
	let data: { recipes?: unknown; skills?: unknown; chats?: unknown; files?: unknown; pages?: unknown };
	try {
		data = JSON.parse(text) as typeof data;
	} catch {
		throw new Error("That is not a KnightCode Bots export: it is not JSON.");
	}
	if (!data || typeof data !== "object" || !Array.isArray(data.recipes))
		throw new Error("That is not a KnightCode Bots export: it has no bots in it.");
	const recipes: Recipe[] = [];
	for (const recipe of data.recipes) {
		try {
			recipes.push(parseRecipe(recipe));
		} catch {}
	}
	const skills = (Array.isArray(data.skills) ? data.skills : []).filter(
		(skill): skill is AccountExport["skills"][number] =>
			typeof skill?.name === "string" && typeof skill.content === "string" && typeof skill.description === "string",
	);
	const count = (value: unknown) => (Array.isArray(value) ? value.length : 0);
	return {
		recipes,
		skills,
		leftBehind: { chats: count(data.chats), files: count(data.files), pages: count(data.pages) },
	};
}

export async function importAccount(
	api: ImportApi,
	data: AccountExport,
): Promise<{ bots: number; skills: number; failed: string[] }> {
	const failed: string[] = [];
	let bots = 0;
	for (const recipe of data.recipes) {
		try {
			await api.importRecipe({
				recipe,
				origin: "self",
				memory: indexes(recipe.memory),
				sharedMemory: [],
				skills: indexes(recipe.skills),
				routines: indexes(recipe.routines),
				plugins: indexes(recipe.plugins),
				runSetup: false,
			});
			bots++;
		} catch {
			failed.push(recipe.profile.name);
		}
	}
	let skills = 0;
	for (const skill of data.skills) {
		try {
			await api.createSkill({
				name: skill.name,
				description: skill.description,
				content: skill.content,
				...(skill.files?.length ? { files: skill.files } : {}),
			});
			skills++;
		} catch {
			failed.push(skill.name);
		}
	}
	return { bots, skills, failed };
}
