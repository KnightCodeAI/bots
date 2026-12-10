---
name: delete-comment
description: "Sort the code comments in a scope into tautology, stale, excuse or decision record, delete them, file an issue per excuse and move each decision into an ADR under docs/adr. Lowers the bots/no-comments lint baseline. Use for /delete-comment, before review, or to pay down the comment baseline."
disable-model-invocation: true
license: MIT, the keep rules from pstack's no-comments and comment-sicko (see THIRD-PARTY-NOTICES.md)
---

# Delete comment

Code says what it does with names, types and tests. A comment is either noise or a sign that something belongs
elsewhere. `bots/no-comments` (in `scripts/lint/bots-plugin.mjs`) bans new ones; the comments that predate it sit in
`scripts/checks/lint-baseline.json`, and this skill pays that baseline down.

## Scope

The caller's paths. Otherwise the files the current branch changed against `main`. `/delete-comment all` is every
file the lint reports.

## Steps

1. List the scope: `node --experimental-strip-types .agents/skills/delete-comment/scripts/comments.ts list <paths> >
   <out>/listing.txt`. Each comment comes with an id (`file:line:column`) and the code after it. `estimate <paths>`
   says how many lines go if every comment does.
2. Sort every comment by the rules in [reviewer.md](reviewer.md). A reviewer does not write the code it judges, so
   prefer a fresh reviewer subagent with `reviewer.md` as its brief, the listing as its input and its own `<out>`
   folder. Never run more than one at a time: past about 500 comments, split the scope by folder and work through the
   parts one after another, or share them between yourself and one reviewer.
3. Check each report before acting on it. Open a sample of every category, and every `keep`. A `keep` survives only
   with a named exception that holds today; a `stale` must name what is gone; an `excuse` must name the hack in code,
   not only in the comment. When in doubt the comment dies.
4. Apply the plans: `node --experimental-strip-types .agents/skills/delete-comment/scripts/comments.ts delete
   <out>/plan.tsv` (one call per plan, or concatenate them). It removes the comment, a JSX `{/* */}` with its braces,
   and the blank line left behind, and prints the counts per category and the lines shed.
5. Decisions: merge the reviewers' drafts by topic into `docs/adr/NNNN-<slug>.md` (next free number, format in
   `docs/adr/README.md`) and add each to the index there. Drop a draft whose decision `docs/` already records.
6. Excuses: one issue per distinct hack, `gh issue create --label comment-excuse`, titled with what to fix, the body
   naming the file and symbol, the deleted comment quoted, and the root-cause fix. Same hack in many places: one
   issue listing them.
7. `bun run format`, `bun run lint:update` (the baseline only goes down), `bun run check-types`, `bun run lint`,
   `bun run check:boundaries` and `bun run check:structure` (a file that shrank under a size limit leaves an
   allowlist entry to delete). Run the tests of every package you touched.
8. Comments outside TypeScript and JavaScript (CSS, shell, YAML, Dockerfiles, SQL) get the same sort by hand; the
   lint does not see them. Never edit a migration already on `main`.

**Reply:** comments deleted per category, comments kept with their exception, lines shed, the ADRs written, the
issues filed, and anything left open.
