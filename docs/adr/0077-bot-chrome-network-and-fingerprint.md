# 0077. Each bot's Chrome has one fixed fingerprint and no traffic around its proxy

- Status: accepted
- Code: `apps/computer/desktop/chrome-flags.ts` (`chromeFlags`), `apps/computer/bridge/browser.ts` (`ensureChrome`)

## Context

Sites rate-limit or block browsers whose fingerprint shifts between visits or whose location does not match their
language and time zone. When a bot's traffic goes through the owner's home connection or Tailscale, any connection
that bypasses the proxy leaks the computer's real address and breaks the match.

## Decision

- One persistent profile per bot (`--user-data-dir`), never shared.
- One fingerprint per profile: fixed window position and size, `--lang`/`--accept-lang` from `KB_LANGUAGE` (default
  `en-US`) and the time zone from `TZ`, both set to match the exit address.
- `--force-webrtc-ip-handling-policy=disable_non_proxied_udp`: WebRTC never sends UDP outside the proxy.
- `--disable-quic` whenever a proxy is set: QUIC is UDP and would bypass an HTTP proxy.
- The DevTools port binds to `127.0.0.1` only.

Rejected: Chrome defaults (random window size, WebRTC leaking local and public addresses, QUIC bypassing the proxy).

## Consequences

Sessions stay signed in and look like the same person. Removing `--disable-quic` or the WebRTC policy silently leaks
the real address when home routing is on; no test catches it. Binding the debugging port to all interfaces would let
other processes drive the bot's browser.
