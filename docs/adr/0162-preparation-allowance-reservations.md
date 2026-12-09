# 0162. Preparation reserves a request's worst-case cost under the account lock before it runs

- Status: accepted
- Code: `packages/core/src/nudges/allowance.ts` (`maxRequestCost`, `reserveSpend`, `settleSpend`)

## Context

Automatic preparation spends from a monthly allowance, and several bots may make model requests at once.

## Decision

Before each request its maximum cost (every input character as a token at the dearest input rate, cache writes
included, plus the whole output budget at the dearest output rate) is reserved under the account's spend row lock; the
real cost replaces the reservation when the request ends. A request that does not fit, or arrives while preparation is
paused, does not run. The estimate is deliberately high: the allowance must hold.

## Consequences

Parallel requests cannot spend the same remainder. Reserving the expected rather than the maximum cost lets the
allowance overrun.
