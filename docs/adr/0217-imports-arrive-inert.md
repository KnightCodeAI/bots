# 0217. Imported and templated bots arrive inert and without secrets

- Status: accepted
- Code: `packages/ui/src/features/bot/agent-folder.ts` (`wanted`, `readZip`), `packages/ui/src/features/bot/RecipePreview.tsx` (`defaultSelection`, `cleanRecipe`), `packages/ui/src/features/bot/ImportAgent.tsx`, `packages/protocol/src/recipe.ts` (`routines`), `packages/protocol/src/team.ts`, `packages/ui/src/features/bot/templates-data.ts`

## Context

A bot can come from another agent app's folder or zip, a pasted recipe, a team file or a template. These sources hold
things that act on their own (routines, apps, setup commands), other people's memory, and often secrets (`.env`,
auth files, keys pasted into instructions). A zip can also be crafted to unpack far beyond its declared size.

## Decision

Imports are read on the owner's device and nothing is uploaded until the owner reviewed the preview and pressed
Create. Only a fixed list of files is opened; settings and secret-looking files are never read. Zip entries are
limited to 1 MB unpacked, checked by the directory and again after unpacking; encrypted entries are skipped.
Credential-like text is removed from every field. Instructions and skills start ticked; memory, routines, apps and
setup start unticked. Routines arrive paused, team files and templates carry no files, credentials or memory.

## Consequences

An import never starts acting or leaks a key by itself. Reading more files, ticking routines by default, or
uploading before review would let a foreign folder run work or carry a secret into the account unseen.
