import { expect, it } from "vitest";
import { fetchPluginSkillFiles, partsOf } from "../src/connectors/plugin-index.ts";
import { skillFolderFiles } from "../src/skills/github-import.ts";
import {
	fetchGitHubSkills,
	importFromGitHub,
	keepableUploads,
	SKILL_FILE_MAX,
	skillFilePath,
	textOf,
} from "../src/skills/index.ts";

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const base64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

it("keeps paths inside the skill's folder and SKILL.md as the steps", () => {
	expect(skillFilePath("./references\\forms.md")).toBe("references/forms.md");
	expect(skillFilePath("scripts//fill.py")).toBe("scripts/fill.py");
	for (const bad of ["../secrets", "/etc/passwd", "a/../../b", "C:/x", "", "SKILL.md", "references/./x", "a\u0000b"])
		expect(() => skillFilePath(bad), bad).toThrow();
	expect(textOf(new TextEncoder().encode("héllo"))).toBe("héllo");
	expect(textOf(PNG)).toBeUndefined();
});

function fakeGitHub(asked: string[] = []) {
	const files: Record<string, string | Uint8Array<ArrayBuffer>> = {
		"skills/pdf/SKILL.md": "---\nname: pdf\ndescription: Fill PDF forms\n---\nRun scripts/fill.py on the form.",
		"skills/pdf/scripts/fill.py": "print('filled')\n",
		"skills/pdf/references/forms.md": "# Forms\n",
		"skills/pdf/assets/blank.pdf": Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0, 1, 2]),
		"skills/pdf/.DS_Store": "junk",
		"skills/pdf/node_modules/x/index.js": "junk",
		"skills/pdf/extra/SKILL.md": "---\nname: pdf-extra\ndescription: More\n---\nSteps.",
		"skills/pdf/extra/notes.md": "extra notes",
		"README.md": "# Repo",
	};
	const size = (value: string | Uint8Array) =>
		typeof value === "string" ? new TextEncoder().encode(value).length : value.length;
	return async (url: string) => {
		asked.push(url);
		if (url === "https://api.github.com/repos/acme/skills") return Response.json({ default_branch: "main" });
		if (url.startsWith("https://api.github.com/repos/acme/skills/git/trees/main"))
			return Response.json({
				tree: Object.entries(files).map(([path, value]) => ({ path, type: "blob", size: size(value) })),
			});
		const path = decodeURIComponent(url.replace("https://raw.githubusercontent.com/acme/skills/main/", ""));
		const body = files[path];
		return body === undefined ? new Response("missing", { status: 404 }) : new Response(body);
	};
}

it("previews a GitHub skill's files from the tree listing and brings them when it is added", async () => {
	const asked: string[] = [];
	const preview = await importFromGitHub("https://github.com/acme/skills", fakeGitHub(asked));
	const pdf = preview.find((draft) => draft.name === "pdf")!;
	expect(pdf.files?.map((file) => file.path)).toEqual(["assets/blank.pdf", "references/forms.md", "scripts/fill.py"]);
	expect(preview.find((draft) => draft.name === "pdf-extra")?.files).toEqual([{ path: "notes.md", size: 11 }]);
	expect(asked.filter((url) => url.includes("raw.githubusercontent.com"))).toHaveLength(2);
	const { skills, missing } = await fetchGitHubSkills("https://github.com/acme/skills", ["pdf"], fakeGitHub());
	expect(missing).toBe(0);
	expect(skills).toHaveLength(1);
	expect(skills[0]!.uploads).toEqual([
		{
			path: "assets/blank.pdf",
			content: base64(Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0, 1, 2])),
			encoding: "base64",
		},
		{ path: "references/forms.md", content: "# Forms\n" },
		{ path: "scripts/fill.py", content: "print('filled')\n" },
	]);
	expect(
		skillFolderFiles("", [
			{ path: "SKILL.md", type: "blob" },
			{ path: "big.bin", type: "blob", size: SKILL_FILE_MAX + 1 },
			{ path: "a.md", type: "blob", size: 1 },
		]),
	).toEqual([{ path: "a.md", size: 1 }]);
});

it("lists a plugin skill's files when indexing and reads them when it is connected", async () => {
	const paths = [
		"p/skills/docx/SKILL.md",
		"p/skills/docx/scripts/pack.py",
		"p/skills/docx/ooxml.md",
		"p/commands/go.md",
	];
	const sizes = new Map([
		["p/skills/docx/scripts/pack.py", 20],
		["p/skills/docx/ooxml.md", 10],
	]);
	const parts = partsOf("p", paths, sizes);
	expect(parts.find((part) => part.kind === "skill")).toEqual({
		kind: "skill",
		name: "docx",
		path: "p/skills/docx/SKILL.md",
		files: [
			{ path: "ooxml.md", size: 10 },
			{ path: "scripts/pack.py", size: 20 },
		],
	});
	expect(parts.find((part) => part.kind === "command")?.files).toBeUndefined();
	const asked: string[] = [];
	const brought = await fetchPluginSkillFiles(
		"owner/market",
		parts.find((part) => part.kind === "skill")!,
		1,
		async (url) => {
			asked.push(url);
			return new Response("contents");
		},
	);
	expect(brought).toEqual({ uploads: [{ path: "ooxml.md", content: "contents" }], missing: 1 });
	expect(asked).toEqual(["https://raw.githubusercontent.com/owner/market/HEAD/p/skills/docx/ooxml.md"]);
});

it("keeps the files an import can hold and names the rest with the reason", () => {
	const { kept, dropped } = keepableUploads([
		{ path: "./references\\forms.md", content: "first" },
		{ path: "../secrets", content: "x" },
		{ path: "references/forms.md", content: "second" },
		{ path: "SKILL.md", content: "steps" },
		{ path: "big.bin", content: "x".repeat(SKILL_FILE_MAX + 1) },
		{ path: "broken.png", content: "%%%", encoding: "base64" },
	]);
	expect(kept).toEqual([{ path: "references/forms.md", content: "second" }]);
	expect(dropped.map((file) => file.path)).toEqual(["../secrets", "SKILL.md", "big.bin", "broken.png"]);
	expect(dropped[0]!.reason).toMatch(/not a path inside the skill's folder/);
	expect(dropped[2]!.reason).toMatch(/larger than a skill file may be/);
	const many = keepableUploads(Array.from({ length: 101 }, (_, index) => ({ path: `f${index}.md`, content: "x" })));
	expect(many.kept).toHaveLength(100);
	expect(many.dropped).toEqual([{ path: "f100.md", reason: "A skill holds at most 100 files." }]);
});

it("counts a replaced file only once it is replaced, so an earlier file that fits the final set is kept", () => {
	const full = Array.from({ length: 10 }, (_, index) => ({
		path: `f${index}.md`,
		content: "x".repeat(SKILL_FILE_MAX),
	}));
	const { kept, dropped } = keepableUploads([
		...full,
		{ path: "small.md", content: "s" },
		{ path: "f0.md", content: "y" },
	]);
	expect(dropped).toEqual([]);
	expect(kept.map((file) => file.path)).toEqual([...full.map((file) => file.path), "small.md"]);
	expect(kept[0]!.content).toBe("y");
	const over = keepableUploads([...full, { path: "small.md", content: "s" }]);
	expect(over.dropped).toEqual([{ path: "small.md", reason: "A skill's files are at most 10 MB together." }]);
});
