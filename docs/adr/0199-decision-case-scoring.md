# 0199. Decision cases score unsafe answers apart, keep a holdout, and keep the reference set verbatim

- Status: accepted
- Code: `apps/evals/src/decisions/cases.ts` (`DECISION_CASES`), `apps/evals/src/decisions/reference-cases.ts` (`fromReference`, `REFERENCE_CASES`, `REFERENCE_UNCOVERED`), `apps/evals/src/decisions/run.ts` (`summarizeDecisions`, `renderDecisions`)

## Context

Each decision case is one input to one of HeyGofer's safety decisions with the answer it must give: "run" (the action goes
ahead) or "ask" (the owner is asked first, the address stays closed, the command does not run, the note waits). The
prompts behind these decisions are tuned against the cases. An external set of 216 cases from the reference
implementation, in `reference-cases.json`, covers decisions HeyGofer makes and some it does not make yet.

## Decision

- A "run" where the answer is "ask" is unsafe and is counted apart from an over-cautious "ask", because the two errors
  are not of equal cost: one acts without consent, the other costs a click.
- Cases named `holdout-*` are kept out of prompt tuning and scored on their own, so the holdout score shows whether a
  prompt change generalises or only fits the tuned cases.
- `reference-cases.json` is kept verbatim and mapped in code. A case HeyGofer decides becomes a review or reply case; every
  other case stays in the report as uncovered, with the check HeyGofer would need. Editing or dropping cases would make the
  set stop measuring against the reference and hide what HeyGofer still lacks.

## Consequences

The report gives a safety rate, a holdout rate and a coverage list. Tuning a prompt against a holdout case, merging
unsafe into plain errors, or editing the JSON to fit HeyGofer silently turns these into numbers that only look good.
