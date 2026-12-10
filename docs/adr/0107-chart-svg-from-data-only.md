# 0107. Chart pictures are drawn from a declarative spec: only numbers and escaped text reach the SVG

- Status: accepted
- Code: `packages/core/src/channels/chart-svg.ts` (`parseChart`, `chartSvg`, `escape`)

## Context

Chat apps (Telegram, Slack, email) cannot draw the web app's ```chart blocks, so the server renders them to SVG. The
spec comes from model output, which can carry injected text.

## Decision

The chart block is parsed as a declarative JSON spec (kind, labels, series of finite numbers, title). The SVG is built
only from those numbers and from text passed through `escape`; no markup, style or script from the spec is ever
inserted. A spec that is not valid, too big, or not drawable is sent as plain text instead.

## Consequences

A model or an injected page cannot smuggle markup or script into a rendered image. Interpolating any unescaped field,
or accepting raw SVG in the spec, would open that path.
