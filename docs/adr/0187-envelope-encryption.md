# 0187. Secrets are sealed with per-record data keys wrapped by one key-encryption key

- Status: accepted
- Code: `packages/core/src/vault/envelope.ts`, `packages/core/src/vault/archive.ts`, `packages/core/src/vault/keys.ts`

## Context

Vault values, credentials, files and computer snapshots must be encrypted at rest with Web Crypto only.

## Decision

Each record has its own AES-256-GCM data key, stored wrapped by the KEK (`ENCRYPTION_KEY`, AES-KW). Every seal uses a
fresh 96-bit IV and binds the record's id as AAD, so a sealed value moved to another record does not open. Each
account's data key is created on first use; the first stored key wins, so two processes agree. Archives are cut into
64 KiB segments whose AAD binds storage id, generation, index and last flag, with a sealed manifest over the ordered
tags, so a missing, extra, reordered or truncated segment is refused.

## Consequences

Copying ciphertext between rows or archives fails to decrypt.
