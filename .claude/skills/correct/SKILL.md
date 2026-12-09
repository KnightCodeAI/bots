---
name: correct
description: "Find the mistakes agents keep repeating in this repo and make each one impossible. Try architecture first, then types, then a lint whose error names the fix, then a test, and write docs last. Prove each check fails on a real past mistake. Repeat this each time the operator corrects you. Use for /correct."
disable-model-invocation: true
license: MIT, from pstack (see THIRD-PARTY-NOTICES.md)
---

# Correct

The operator keeps correcting agents in this repo for the same mistakes. Change the repo so the next agent can't make them.

Assume every contributor is an agent that sees only the files it opened, copies the nearest example, and takes the shortest path that compiles. Design the repo so a change that looks right from one file is right for the whole repo.

## Find the mistake classes

First, read recent commits, reverts, review comments, agent instruction files, and comments that explain workarounds. Group the mistakes into classes. A class counts once it has happened twice.

## Fix each class at the highest level that works

1. **Eliminate it with architecture.** Give each piece of state one owner and each task one supported way. Hide internals so the wrong import fails. Replace hand-synced lists with one source of truth. Delete old ways and dead code an agent would copy.
2. **Enforce it with types so the bad state can't be written.** If bad code still compiles, add a check whose error
   names the file, type, or function to use instead: an oxlint rule in `scripts/lint/bots-plugin.mjs`, or a check in
   `scripts/checks/` run by CI and, when fast, the pre-commit hook. If the pattern is already common, fail only when a
   change adds more: freeze today's count (`scripts/checks/lint.ts --freeze` once, when the rule is introduced) or
   list each old case with a reason in the check's allowlist.
3. **Test the behavior.** Fix or delete any test that still passes when the behavior it checks breaks, or that fails when only the internals change.
4. **Write docs or agent rules last, only for judgment calls.** Nothing fails when an agent skips them.

## Fix and prove

Then fix the most frequent classes now. Never commit unless the operator asks; when they do, one commit per class.
Prove each new check fails on a real past mistake, and show that failure in the PR's Verification section. Run the
same command locally and in CI. A new exception is a line disable with its reason
(`// oxlint-disable-next-line <rule> -- <reason>`) or an allowlist entry with its reason, and the operator approves it
in review. The baselines only go down: `bun run lint:update` lowers them after a fix.

## Keep the rule table

Last, keep the table in `AGENTS.md` (`Rules the repo enforces`) that pairs each rule with what enforces it. When the operator corrects you, fix the mistake and add the rule. If the rule was already there and nothing enforces it, that's a repeat, so fix it at the highest level in the same change. Drop a rule once its mistake can't happen.

**Reply:** each class with its evidence, the level you picked, and why a higher level didn't work.
