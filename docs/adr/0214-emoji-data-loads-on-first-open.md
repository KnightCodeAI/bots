# 0214. The emoji data loads the first time a picker opens

- Status: accepted
- Code: `packages/ui/src/features/chat/EmojiPicker.tsx` (`loadSections`)

## Context

The full picker needs emojibase's compact data and group names, about half a megabyte. Most sessions never open
"More emoji".

## Decision

The data is a dynamic `import()` cached in one promise, made the first time a picker opens, not a static import.

## Consequences

The app's first load stays small; the first opening waits for the chunk. A static import would add the data to the
main bundle for every visit.
