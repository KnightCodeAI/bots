# Bots desktop

The Bots desktop app: its own app, separate from the KnightCode desktop app. Bots used to run as a tab inside the
KnightCode desktop app; that integration was removed from KnightCode when Bots moved to this repository, and all of its
code was brought here.

## What is here

- `src/main/` — the main-process Bots client, ready to reuse as is: linking the user's own computer
  (`computer-link.ts`, `egress-proxy.ts`), provider sign-in (`connect.ts`), the signed-in session (`session.ts`), the
  passkey relay (`passkey-relay.ts`) and the glue that wired them together (`desktop-bots.ts`). Type-checked by the
  root `check-types` and tested by `test/bots-link.test.ts`.
- `reference/knightcode-desktop/` — the parts that only worked inside the KnightCode desktop shell, kept for building
  this app's own shell. Not built or type-checked:
  - `renderer-bots-mount.tsx`, `renderer-bots-backend.ts` — the renderer that mounted `BotsApp` from
    `@knightcode/bots-ui` with a `DesktopHost` and talked to the main process.
  - `product-switcher.tsx` — the KnightCode/Bots switcher (not needed in a separate app).
  - `bots-switcher.e2e.ts` — the end-to-end test of the tab.
  - `knightcode-desktop-integration.patch` — every Bots change ever made to the KnightCode desktop app (22 files:
    `main.ts`, `host.ts`, `shared/host-protocol.ts`, the renderer, styles, tests), as one diff against the KnightCode
    commit the Bots branch started from (3462cd4fc).

## Still to build

The app shell: an Electron main process that opens one window, a renderer that mounts `BotsApp` with a `DesktopHost`
backed by `src/main/`, packaging and updates. Keep native capabilities (computer access, provider sign-in) behind
consent shown by the app itself, never exposed to a hosted page.
