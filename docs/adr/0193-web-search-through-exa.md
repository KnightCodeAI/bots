# 0193. Web search goes through Exa, shared per bot for a few minutes

- Status: accepted
- Code: `packages/core/src/web/web-tools.ts` (`webSearch`, `parseExa`, `SEARCH_REUSE_MS`)

## Context

Bots search the web from datacenter addresses.

## Decision

Search asks Exa's search service, keyless unless the operator sets `EXA_API_KEY`, because DuckDuckGo's page answered
datacenter addresses with its bot check. The same query within ten minutes is answered from the first search and a
concurrent one shares it, since each search is paid; a failure is never kept, and one bot's answers never reach another
bot or account. An unavailable search is not "no results".

## Consequences

Search works from servers. Reverting to scraping a consumer engine brings back bot checks.
