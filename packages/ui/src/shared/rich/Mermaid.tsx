import mermaid from "mermaid";
import { useId } from "react";
import { currentTheme } from "../../framework/theme.ts";
import { usePromise } from "../../framework/hooks.ts";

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
	const { data: drawn } = usePromise(() => {
		configure();
		return mermaid.render(id, source).then(
			(result) => ({ svg: result.svg, error: undefined }),
			(cause: unknown) => ({
				svg: undefined,
				error: cause instanceof Error ? cause.message : "This diagram could not be drawn.",
			}),
		);
	}, [id, source]);
	const svg = drawn?.svg;
	const error = drawn?.error;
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
