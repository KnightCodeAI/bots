import mermaid from "mermaid";
import { useEffect, useId, useState } from "react";
import { currentTheme } from "../../framework/theme.ts";

let configured: "dark" | "light" | undefined;

function configure(): void {
	const theme = currentTheme();
	if (configured === theme) return;
	mermaid.initialize({
		startOnLoad: false,
		securityLevel: "strict",
		theme: theme === "dark" ? "dark" : "neutral",
		fontFamily: "inherit",
	});
	configured = theme;
}

export function Mermaid({ source }: { source: string }) {
	const id = `kb-mermaid-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
	const [svg, setSvg] = useState<string>();
	const [error, setError] = useState<string>();
	useEffect(() => {
		let live = true;
		configure();
		mermaid.render(id, source).then(
			(result) => {
				if (!live) return;
				setError(undefined);
				setSvg(result.svg);
			},
			(cause: unknown) => live && setError(cause instanceof Error ? cause.message : "This diagram could not be drawn."),
		);
		return () => {
			live = false;
		};
	}, [id, source]);
	if (error)
		return (
			<figure className="kb-diagram kb-diagram--error">
				<pre>
					<code>{source}</code>
				</pre>
				<figcaption>{error}</figcaption>
			</figure>
		);
	if (!svg)
		return (
			<pre>
				<code>{source}</code>
			</pre>
		);
	return <figure className="kb-diagram" role="img" aria-label="Diagram" dangerouslySetInnerHTML={{ __html: svg }} />;
}
