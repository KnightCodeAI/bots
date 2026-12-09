# 0146. A bot's computer joins the owner's tailnet with a single-use ephemeral key, in userspace mode

- Status: accepted
- Code: `packages/core/src/desktop/tailscale.ts` (`ephemeralKey`, `joinScript`, `BOT_TAG`, `LOCAL_PROXY`)

## Context

A bot's cloud computer may need the owner's machines on their tailnet, or an exit node so its traffic leaves from the
owner's network. The computer has no TUN device.

## Decision

Each computer start gets a single-use, ephemeral, pre-authorized key tagged `tag:knightcode-bot`, made from the owner's
API token, so the node disappears when the computer stops. `tailscaled` runs in userspace networking; Chrome and the
shell reach the tailnet through its local SOCKS5 and HTTP proxy.

## Consequences

No long-lived node or reusable key is left behind. A reusable key, or kernel networking, would leave stale nodes in the
owner's tailnet or fail on the computer image.
