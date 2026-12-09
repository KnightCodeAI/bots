# 0164. Records from preparation sources are sanitized before any model sees them

- Status: accepted
- Code: `packages/core/src/nudges/sources.ts` (`observations`, `sanitize`, `clean`, `bounded`)

## Context

Preparation reads the owner's records from connected apps; those records are outside data.

## Decision

Each source returns only the owner's records and only reads. At the trust boundary secret fields are dropped, known
secrets redacted, identifiers carrying a secret refused and every payload bounded, before any model sees them. A read
that lands after the connection changed belongs to another revision and is discarded.

## Consequences

Secrets in app data never reach a model through preparation.
