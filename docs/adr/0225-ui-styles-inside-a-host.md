# 0225. The UI restores browser defaults inside its own root at zero specificity

- Status: accepted
- Code: `packages/ui/src/components.css` (`.kb-app`, `.kb-layer`)

## Context

`@heygofer/ui` renders in the web page and inside the desktop app, whose preflight CSS resets browser defaults.

## Decision

Inside the app root and its top-layer host, the browser's defaults are restored wherever a host's reset changed them,
with zero specificity (the `:not()` inside `:where()`), so every component rule wins. A host's own content
(`.kb-host`) is left alone.

## Consequences

The UI looks the same in a host as on the web. A specific reset would override component styles.
