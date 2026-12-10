# 0086. Element refs are valid only on the document they were read from

- Status: accepted
- Code: `apps/computer/bridge/page.ts` (`snapshotDocuments`, `staleRef`, `snapshot`)

## Context

The bot names elements by Chrome's backend node ids. A new page may reuse the same number for a different element,
so a ref from the previous page could click the wrong thing on the next.

## Decision

`snapshot` reads the main frame's loader id (the document) before it reads the accessibility tree. If the page
navigates while the tree is read, the recorded document is the old one, so the refs are refused as stale and never
taken as valid on the new page. `staleRef` refuses a ref whose document changed since the snapshot, or whose element
was removed or replaced.

Rejected: reading the document id after the tree, which can pair old refs with the new document.

## Consequences

A ref either acts on the element the bot saw or is refused with a fresh snapshot. Swapping the read order in
`snapshot` makes a navigation mid-read pass refs from one page as valid on another; nothing but a timing race shows
it.
