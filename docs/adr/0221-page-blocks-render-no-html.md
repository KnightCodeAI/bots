# 0221. Page blocks never render HTML or run script from page data

- Status: accepted
- Code: `packages/ui/src/features/pages/blocks/BlockView.tsx`, `packages/ui/src/features/pages/blocks/TextBlock.tsx`, `packages/ui/src/features/pages/blocks/TableBlock.tsx` (`cellText`), `packages/ui/src/features/pages/blocks/ImageBlock.tsx`

## Context

Page blocks are rendered inside the app's own origin from data a bot wrote, often after reading outside text. A
block that parsed HTML, or loaded an image from any URL, would let that text run script as the owner or track them.

## Decision

Every block kind has its own renderer built from our components. Markdown is rendered by our components and raw HTML
in it shows as text. Table cells that are not strings or numbers show as JSON. Images come only from the owner's file
store by id. The one page kind that runs code, an `html` block, is shown whole in the sandboxed frame instead.

## Consequences

Page data can never reach the DOM as markup. Adding `rehype-raw`, `dangerouslySetInnerHTML` or remote image URLs to a
block would reopen script injection into the app origin.
