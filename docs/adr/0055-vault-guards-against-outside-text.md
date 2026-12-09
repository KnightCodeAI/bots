# 0055. Vault writes are guarded against outside text and never repeated blindly

- Status: accepted
- Code: `packages/adapters/src/bots/vault.ts` (`botVaultTools`, `vaultCallAdapter`)

## Context

A bot's run can contain outside text (a web page, mail, another bot's words) that may try to steer it. The vault holds
the owner's logins and API keys.

## Decision

- While outside text is in play, the bot cannot make a new login: a page could otherwise plant credentials.
- Filling a saved login on a site other than its own always asks the owner, in every approval mode.
- `vault.call` is delivered as kind `neither`: a credentialed write whose answer was lost may or may not have landed,
  so it is never retried automatically.

## Consequences

A prompt injection cannot plant or exfiltrate credentials without the owner seeing a card. Relaxing either gate under
an auto-approve mode, or making `vault.call` retryable, removes that protection; no type catches either change.
