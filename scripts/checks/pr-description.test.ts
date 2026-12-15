import assert from "node:assert/strict";
import { test } from "node:test";
import { checkDescription, screenFiles } from "./pr-description.ts";

const output = "```\napps/api computers   Tests  30 passed (30)\n```";
const body = (verification: string, video = "") =>
	[
		"## Why\n\nA bot's browser keeps its sign-ins.",
		"## What changed\n\n- a list per bot",
		"## Blast radius\n\nWrites happen only after a fill.",
		`## Verification\n\n${verification}`,
		video ? `## Video\n\n${video}` : "",
	].join("\n\n");

test("a description with every section and pasted output passes", () => {
	assert.deepEqual(checkDescription(body(output), ["packages/core/src/memory/notes.ts"]), []);
});

test("a missing or empty section is named", () => {
	const failures = checkDescription(
		"## Why\n\nx\n\n## What changed\n\n<!-- hint -->\n\n## Verification\n\n" + output,
		[],
	);
	assert.deepEqual(failures, [
		"`## What changed` is empty; the PR template lists what it holds.",
		"`## Blast radius` is missing; the PR template lists what it holds.",
	]);
});

test("verification that only describes checks is refused", () => {
	const failures = checkDescription(body("Ran the tests and the type check locally, all of them pass now."), []);
	assert.equal(failures.length, 1);
	assert.match(failures[0], /describes checks but shows none/);
});

test("a screen change needs an uploaded video, and a local path does not count", () => {
	const changed = ["packages/ui/src/features/computer/SignIns.tsx", "packages/core/src/computers/sign-ins.ts"];
	assert.match(checkDescription(body(output), changed)[0], /changes what users see \(packages\/ui\/src/);
	assert.equal(checkDescription(body(output, "Saved at .verify/evidence/pr/journey.webm"), changed).length, 1);
	assert.deepEqual(
		checkDescription(
			body(output, "https://github.com/user-attachments/assets/4f1c2a9e-0b1d-4c2e-9f3a-1a2b3c4d5e6f"),
			changed,
		),
		[],
	);
	assert.deepEqual(
		checkDescription(
			body(output, "[journey](https://github.com/KnightCodeAI/heygofer/releases/download/evidence/pr-journey.webm)"),
			changed,
		),
		[],
	);
});

test("tests and type declarations under the screens are not screen changes", () => {
	assert.deepEqual(
		screenFiles([
			"packages/ui/src/features/chat/Thread.test.tsx",
			"packages/ui/test/point-note.test.ts",
			"apps/web/src/vite-env.d.ts",
			"apps/desktop/src/main/index.ts",
			"apps/desktop/src/renderer/App.tsx",
			"apps/web/index.html",
		]),
		["apps/desktop/src/renderer/App.tsx", "apps/web/index.html"],
	);
});

test("the merged PR #156 would have failed: its screenshots stayed on a laptop", () => {
	const verification = `${output}\n\nScreenshots are in \`.verify/evidence/signed-in-sites/\`.`;
	const failures = checkDescription(body(verification), ["packages/ui/src/features/computer/SignInsDialog.tsx"]);
	assert.equal(failures.length, 1);
	assert.match(failures[0], /must link an uploaded recording/);
});
