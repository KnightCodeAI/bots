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

const propertyName = (node) =>
	!node.computed ? node.property.name : node.property.type === "Literal" && typeof node.property.value === "string" ? node.property.value : undefined;

const DIRECTIVE = /^\s*(oxlint-|eslint-|@ts-expect-error|prettier-ignore)|^\/\s*<reference /;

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
