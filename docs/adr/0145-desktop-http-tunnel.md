# 0145. HTTP to local models goes as raw HTTP/1.1 over the desktop app's connection

- Status: accepted
- Code: `packages/core/src/desktop/http-tunnel.ts` (`requestBytes`, `HttpResponseReader`)

## Context

A local model runs on the owner's computer, reachable only through a raw connection the desktop app opens.

## Decision

The request is written as HTTP/1.1 bytes asking the server to close after its answer and not to compress it; a header
whose name or value holds a line break is dropped, since it would start a new header. The reader handles a length,
chunks, or an answer that ends when the connection closes, skips 1xx answers, and reads the length and transfer
encoding before handing the head on, because its receiver may change the headers.

## Consequences

No HTTP client is needed on that path. Reading the headers after the handoff misreads bodies whose receiver rewrote
them.
