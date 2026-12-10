# 0148. A file body is stored before its index row, outside any transaction

- Status: accepted
- Code: `packages/core/src/files/files.ts` (`putFile`, `deleteAccountObjects`)

## Context

File bodies live in object storage sealed with the account's data key and the file id as AAD; the index is the `files`
table.

## Decision

The body is uploaded outside any transaction, then indexed, so a slow upload never holds a database connection. An
upload whose index row never lands leaves an object no file names; account deletion removes it with the rest of the
account's prefix.

## Consequences

Orphans are possible but bounded and cleaned at deletion. Uploading inside the transaction would hold a pooled
connection for the length of the upload.
