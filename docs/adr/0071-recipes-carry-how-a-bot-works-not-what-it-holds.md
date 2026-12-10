# 0071. Recipes, team files and templates carry how a bot works, not what it holds or can spend

- Status: accepted
- Code: `apps/api/src/routes/recipe.ts` (`duplicateBot`, `importParts`, `teamOf`), `apps/api/src/app.ts` (`/t/:token`), `apps/api/src/routes/index.ts` (`newBot`)

## Context

Bots are copied, imported from recipes, shared as team files by public link, and created from templates. These files
travel between people, and a link can be read by any site.

## Decision

- A team file holds no memory, and every secret-shaped value in its text is redacted and counted for the owner. That
  is why `/t/:token` may be read by any site.
- Apps are listed by name only, and whoever imports the file connects their own accounts.
- Routines from a team file, a recipe or a template arrive paused, and a template's routines have no trigger.
- Notes imported from another person's recipe are marked as outside text, so they get the same review as other
  untrusted input.
- A duplicated bot starts on the shared computer. A second, paid computer is the owner's choice each time.

## Consequences

Sharing a bot leaks no secrets or memory, and importing one does not start spending or acting on its own. If routines
were imported active, or memory or secrets were included, a shared link would carry private data and run work
without consent.
