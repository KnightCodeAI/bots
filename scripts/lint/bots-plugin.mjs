const HOOKS = {
	useEffect:
		"UI code outside framework/ and client/ does not call useEffect. Load data with useResource (client/store.ts); listen with useEventListener, useMediaQuery or useResizeObserver and run on a clock with useInterval or useTimeout (framework/hooks.ts); compute derived values during render. A need these do not cover becomes a hook in framework/hooks.ts.",
	useLayoutEffect:
		"UI code outside framework/ and client/ does not call useLayoutEffect. Measure with useResizeObserver (framework/hooks.ts) or a ref callback; a need it does not cover becomes a hook in framework/hooks.ts.",
	useInsertionEffect: "UI code outside framework/ and client/ does not call useInsertionEffect; it is for CSS-in-JS libraries.",
};
const TIMERS = {
	setTimeout:
		"UI code outside framework/ and client/ does not use setTimeout. Use useTimeout (framework/hooks.ts). A timer that waits for something else to happen first hides an ordering bug: fix the order instead.",
	setInterval: "UI code outside framework/ and client/ does not use setInterval. Use useInterval (framework/hooks.ts).",
	requestAnimationFrame:
		"UI code outside framework/ and client/ does not use requestAnimationFrame. Animate with CSS; a frame loop that is truly needed becomes a hook in framework/hooks.ts.",
	requestIdleCallback:
		"UI code outside framework/ and client/ does not use requestIdleCallback: work deferred to idle time races with everything else. Do it in order, or add a hook to framework/hooks.ts.",
};

const PORTABLE = {
	urlPathname:
		"URL.pathname is not a file path on Windows (it reads /C:/...). Use fileURLToPath(url) from node:url, or import.meta.dirname and import.meta.filename.",
	home: "HOME is not set on Windows. Use homedir() from node:os.",
	tmp: "/tmp does not exist on Windows. Use tmpdir() from node:os, or mkdtempSync(join(tmpdir(), \"name-\")).",
	posixCommand:
		"{{command}} is not a command on Windows. Do the work with node:fs or node:child_process (run Node itself with process.execPath), or branch on process.platform and disable this rule on the line with the reason.",
	splitLines:
		'Text read from a file or a process ends lines with "\\r\\n" on Windows. Split on /\\r?\\n/ instead of "\\n".',
	splitPath: 'Paths from node:path use "\\" on Windows. Split on sep from node:path, or on /[\\\\/]/, instead of "/".',
};
const POSIX_COMMANDS = new Set(
	"sh bash zsh rm cp mv ln ls cat chmod chown which kill pkill killall ps lsof grep sed awk find touch mkdir head tail xargs open".split(" "),
);
const SPAWNS = new Set(["spawn", "spawnSync", "exec", "execSync", "execFile", "execFileSync", "fork"]);
const READS = new Set(["readFileSync", "readFile", "execSync", "execFileSync", "spawnSync"]);
const PATH_FUNCTIONS = new Set(["join", "resolve", "relative", "dirname", "normalize", "fileURLToPath"]);

const calleeName = (node) =>
	node?.type !== "CallExpression"
		? undefined
		: node.callee.type === "Identifier"
			? node.callee.name
			: node.callee.type === "MemberExpression" && !node.callee.computed
				? node.callee.property.name
				: undefined;
const stringValue = (node) =>
	node?.type === "Literal" && typeof node.value === "string"
		? node.value
		: node?.type === "TemplateLiteral" && node.quasis.length > 0
			? node.quasis[0].value.cooked
			: undefined;
function readOf(node) {
	while (node) {
		if (node.type === "AwaitExpression") node = node.argument;
		else if (node.type === "MemberExpression") node = node.object;
		else if (node.type === "CallExpression" && node.callee.type === "MemberExpression" && !READS.has(calleeName(node)))
			node = node.callee.object;
		else break;
	}
	return READS.has(calleeName(node)) ? node : undefined;
}
const isImportMetaUrl = (node) =>
	node?.type === "MemberExpression" && node.object.type === "MetaProperty" && node.property.name === "url";

const propertyName = (node) =>
	!node.computed ? node.property.name : node.property.type === "Literal" && typeof node.property.value === "string" ? node.property.value : undefined;

const DIRECTIVE =
	/^\s*((oxlint|eslint)-(disable|enable)|@ts-expect-error|prettier-ignore|@vitest-environment|@vite-ignore|[@#]__PURE__)|^\/\s*<reference /;

export default {
	meta: { name: "bots" },
	rules: {
		"no-comments": {
			meta: {
				type: "suggestion",
				messages: {
					comment:
						"No comments. Say it with a name, a type or a test. A non-obvious decision goes in docs/adr/; a workaround is an issue to fix, not a note. Run /delete-comment to sort existing ones.",
				},
			},
			create(context) {
				return {
					Program() {
						for (const comment of context.sourceCode.getAllComments())
							if (comment.type !== "Shebang" && !DIRECTIVE.test(comment.value))
								context.report({ loc: comment.loc, messageId: "comment" });
					},
				};
			},
		},
		"windows-portable": {
			meta: { type: "problem", messages: PORTABLE },
			create(context) {
				const childProcess = new Set();
				const spawns = new Set();
				const isSpawn = (callee) =>
					callee.type === "Identifier"
						? spawns.has(callee.name)
						: callee.type === "MemberExpression" &&
							callee.object.type === "Identifier" &&
							childProcess.has(callee.object.name) &&
							SPAWNS.has(propertyName(callee));
				return {
					ImportDeclaration(node) {
						if (node.source.value !== "node:child_process" && node.source.value !== "child_process") return;
						for (const specifier of node.specifiers)
							if (specifier.type === "ImportSpecifier") {
								if (SPAWNS.has(specifier.imported.name)) spawns.add(specifier.local.name);
							} else childProcess.add(specifier.local.name);
					},
					MemberExpression(node) {
						const name = propertyName(node);
						if (name === "pathname") {
							const url = node.object;
							if (isImportMetaUrl(url) || (url.type === "NewExpression" && url.arguments.some(isImportMetaUrl)))
								context.report({ node, messageId: "urlPathname" });
						}
						if (name === "HOME" && propertyName(node.object) === "env" && node.object.object?.name === "process")
							context.report({ node, messageId: "home" });
					},
					Literal(node) {
						if (typeof node.value === "string" && /^\/tmp(\/|$)/.test(node.value)) context.report({ node, messageId: "tmp" });
					},
					TemplateLiteral(node) {
						if (/^\/tmp(\/|$)/.test(node.quasis[0]?.value.cooked ?? "")) context.report({ node, messageId: "tmp" });
					},
					CallExpression(node) {
						const name = calleeName(node);
						if (isSpawn(node.callee)) {
							const command = stringValue(node.arguments[0])?.trim().split(/\s+/)[0]?.split("/").at(-1);
							if (command && POSIX_COMMANDS.has(command))
								context.report({ node: node.arguments[0], messageId: "posixCommand", data: { command } });
						}
						if (name === "split" && node.callee.type === "MemberExpression") {
							const by = stringValue(node.arguments[0]);
							if (by === "\n" && node.arguments[0].type === "Literal" && readOf(node.callee.object))
								context.report({ node: node.arguments[0], messageId: "splitLines" });
							if (by === "/" && PATH_FUNCTIONS.has(calleeName(node.callee.object)))
								context.report({ node: node.arguments[0], messageId: "splitPath" });
						}
					},
				};
			},
		},
		"no-raw-effects": {
			meta: { type: "problem", messages: { ...HOOKS, ...TIMERS } },
			create(context) {
				const hooks = new Map();
				return {
					ImportDeclaration(node) {
						if (node.source.value !== "react") return;
						for (const specifier of node.specifiers)
							if (specifier.type === "ImportSpecifier" && Object.hasOwn(HOOKS, specifier.imported.name))
								hooks.set(specifier.local.name, specifier.imported.name);
					},
					Identifier(node) {
						const parent = node.parent;
						if (parent?.type === "MemberExpression" && parent.property === node && !parent.computed) return;
						if (parent && (parent.type === "Property" || parent.type === "MethodDefinition") && parent.key === node && !parent.computed) return;
						if (parent?.type.startsWith("Import")) return;
						if (hooks.has(node.name)) context.report({ node, messageId: hooks.get(node.name) });
						else if (Object.hasOwn(TIMERS, node.name)) context.report({ node, messageId: node.name });
					},
					MemberExpression(node) {
						const name = propertyName(node);
						if (name && (Object.hasOwn(TIMERS, name) || Object.hasOwn(HOOKS, name))) context.report({ node: node.property, messageId: name });
					},
				};
			},
		},
	},
};
