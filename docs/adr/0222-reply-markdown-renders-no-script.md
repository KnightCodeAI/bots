# 0222. Replies render through our components; no reply content runs code

- Status: accepted
- Code: `packages/ui/src/shared/rich/Markdown.tsx` (`Markdown`, `safeHref`), `packages/ui/src/shared/rich/MathTex.tsx` (`renderTex`), `packages/ui/src/shared/rich/Mermaid.tsx`, `packages/ui/src/shared/rich/Chart.tsx`

## Context

A bot's reply is model output, often shaped by web pages and mail. It is rendered in the app's origin, next to the
owner's session. Markdown, math, diagrams and charts all have features that can run script or fetch URLs.

## Decision

Markdown goes through marked's lexer only and is rendered by our components; raw HTML shows as its source text.
Links open only for web and mail schemes, never `javascript:` or data URLs. KaTeX runs in untrusted mode with no
`\href`, `\url`, `\html*` or `\includegraphics` and with size and macro limits; its HTML is the only injected markup
besides Mermaid's, which runs in strict mode (labels escaped, click handlers off). Charts are plain SVG from a
declarative spec.

## Consequences

A reply can neither run script nor stall the page. Switching to marked's HTML renderer, trusting KaTeX, or loosening
Mermaid's security level would open script injection into the app origin; no test covers each path.
