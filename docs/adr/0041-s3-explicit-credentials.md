# 0041. Object storage requires explicit S3 credentials

- Status: accepted
- Code: `packages/adapters/src/files/object-storage.ts` (`objectStorageFrom`)

## Context

The AWS SDK falls back to a default credential chain (environment, shared config files, instance or task roles)
when no credentials are passed. On a host that also runs other workloads, that chain can resolve credentials meant
for something else, for example the host's IAM role with access to unrelated buckets.

## Decision

`objectStorageFrom` requires `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY` alongside `S3_BUCKET` and throws when they
are missing, instead of letting the SDK pick credentials from its default chain.

## Consequences

The store only ever acts with credentials configured for it, and a misconfiguration fails at start. Deployments on
role-based credentials must still set keys explicitly. Dropping the check would let the files store borrow whatever
the host's chain resolves, with no test noticing.
