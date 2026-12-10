# 0103. Model credentials come only from the account; local model keys never leave the owner's computer

- Status: accepted
- Code: `packages/core/src/bots/models.ts` (`accountModels`), `packages/core/src/bots/local-models.ts` (`localProvider`, `withLocalModels`)

## Context

The model library can read API keys from the process environment and config files. On a hosted server those are the
operator's keys. Local model servers (Ollama, LM Studio, llama.cpp, vLLM) run on the owner's computer, which the cloud
cannot reach directly, and may have their own key.

## Decision

`accountModels` builds providers only over the account's own credential store; auth never reads the server's
environment or files. Without credentials only the development model server answers. A local server is a provider
whose requests go through a fetch that tunnels down the desktop app's link; the cloud side sends a placeholder key
("local") and the desktop app adds the real one where the request leaves for the owner's computer. Which local models
are offered, and which read images, is the owner's choice in Settings.

## Consequences

One account can never spend another's or the operator's keys, and a local server's key never reaches the cloud.
Letting auth fall back to environment variables would offer the operator's keys to every account; sending the local
key from the cloud would store a secret the cloud does not need.
