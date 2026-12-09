# 0026. The runtime role sees every row of the job queue

- Status: accepted
- Code: `packages/adapters/src/providers/jobs/graphile/migrate.ts` (`migrateJobQueue`)

## Context

Account tables sit behind row-level security, so the runtime role sees only the current account's rows.
graphile-worker's migrations turn row-level security on for its own tables and add no policy, so only the owner
login could read or write jobs; the API and worker run as the runtime role.

## Decision

After graphile-worker's migrations, grant its schema to the runtime role and add a `runtime_all` policy
(`USING (true)`) on every graphile table with row-level security. This is safe because those tables hold job names,
keys and payload ids, never account content. We rejected running the queue as the owner login, which would give
the runtime processes owner rights.

## Consequences

Any process can add and run jobs for any account, as the queue requires. The policy stays safe only while payloads
hold ids, not content: a job payload carrying account data would be readable across accounts.
