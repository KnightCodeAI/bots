import { useState } from "react";
import { usePromise } from "../../framework/hooks.ts";

type KatexModule = typeof import("katex").default;
let loading: Promise<KatexModule> | undefined;
let loaded: KatexModule | undefined;

function loadKatex(): Promise<KatexModule> {
	loading ??= import("katex").then((module) => {
		loaded = module.default;
		return loaded;
	});
	return loading;
}

export function renderTex(katex: KatexModule, tex: string, display: boolean): string | undefined {
	try {
		return katex.renderToString(tex, {
			displayMode: display,
			throwOnError: true,
			trust: false,
			strict: "ignore",
			maxSize: 20,
			maxExpand: 500,
			output: "htmlAndMathml",
		});
	} catch {
		return undefined;
	}
}

export function MathTex({ tex, display }: { tex: string; display: boolean }) {
	const [first] = useState(() => (loaded ? renderTex(loaded, tex, display) : undefined));
	const { data: drawn } = usePromise(
		async () => ({ html: renderTex(await loadKatex(), tex, display) }),
		[tex, display],
	);
	const html = drawn ? drawn.html : first;
	const failed = drawn !== undefined && drawn.html === undefined;
	if (html)
		return display ? (
			<div className="kb-math kb-math--display" dangerouslySetInnerHTML={{ __html: html }} />
		) : (
			<span className="kb-math" dangerouslySetInnerHTML={{ __html: html }} />
		);
	const source = display ? `$$${tex}$$` : `$${tex}$`;
	return display ? (
		<pre className="kb-math kb-math--source" title={failed ? "This formula could not be drawn." : undefined}>
			<code>{source}</code>
		</pre>
	) : (
		<code className="kb-math--source" title={failed ? "This formula could not be drawn." : undefined}>
			{source}
		</code>
	);
}
