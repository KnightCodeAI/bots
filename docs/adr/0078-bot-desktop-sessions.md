# 0078. Each bot gets its own OS user and a fixed, guarded desktop

- Status: accepted
- Code: `apps/computer/bridge/desktop.ts` (`ensureUser`, `allocate`, `registerPorts`, `ensureSession`)

## Context

Several bots share one computer. They must not read each other's files, drive each other's browser or watch each
other's screen, and a restored workspace must find each bot's profile where it left it.

## Decision

- Each bot runs as its own OS user (`bot_<16 hex>`), home `700`, in the `botshare` group so `/home/shared` is the only
  common folder.
- Each bot gets its own display, VNC port and Chrome debugging port, numbered from a slot allocated once and stored in
  `/var/lib/kb/sessions.json`, so a restored workspace gets the same numbers and finds the same profile.
- The loopback ports are written to `/etc/netguard-ports` with their owner's uid, so only that bot user (and root) can
  connect to them.
- A session counts as started only once the VNC port accepts a connection, not when the X11 socket appears: x11vnc
  starts listening after X, and a viewer upgraded in between loses its first connection
  (`apps/computer/test/vnc-check.ts` checks this against a real computer).

Rejected: one shared desktop user (no isolation) and fresh numbers each start (profiles and ports move after a
restore).

## Consequences

Isolation rests on Unix permissions plus netguard. Dropping `registerPorts`, the `700` mode, or the stored allocation
breaks isolation or restores without any unit test failing. Waiting only for the X11 socket brings back the lost
first VNC connection.
