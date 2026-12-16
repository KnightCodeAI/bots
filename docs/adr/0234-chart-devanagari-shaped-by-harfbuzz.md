# 0234. Devanagari chart text is shaped by HarfBuzz and drawn as glyph outlines

- Status: accepted
- Supersedes: 0233 (its fonts, its one family per chart, and its rule that Indic scripts go as text)
- Code: `packages/adapters/src/channels/charts.ts` (`FONTS`, `UNSHAPED`, `chartFont`, `shaper`),
  `packages/adapters/src/channels/shaped-text.ts` (`shaperFor`), `infra/bundle.ts` (`EXTERNAL`)

## Context

0233 sends every chart with Indic text as plain text, because resvg misplaces Devanagari vowel signs with every font
tried: "सार" loses its "ा". Hindi is a large share of the owners these charts are for, and Chromium draws the same font
correctly, so the font is not the problem: resvg's shaper is.

## Decision

- 0233 stands for every other script: each chart is drawn in the first family of `FONTS` that holds all its
  characters, now Libre Franklin, Noto Sans (Greek), Noto Sans Arabic, Noto Sans Devanagari, Noto Sans SC and Noto
  Sans KR, and a chart that needs two families is sent as text.
- Noto Sans Devanagari is a `shaped` family, one whole TTF. resvg's text engine never sees its text: HarfBuzz
  (`harfbuzzjs`) shapes each `<text>` of the chart, and the glyph outlines replace it as SVG paths. HarfBuzz's advances
  also measure labels. Each run of one script is shaped on its own, so "Q1 बिक्री" shapes its Hindi as Devanagari,
  not as Latin.
- Other Indic scripts (`UNSHAPED`) still count as held by no font and are sent as text. Adding one is its whole font
  file as another `shaped` family.
- `harfbuzzjs` is imported only when a shaped chart is drawn, and a failed load is retried on the next chart. The
  server bundle leaves it external: it reads `harfbuzz.wasm` from beside its own file at import, and a bundled copy
  looks in `dist/` and cannot start.

## Consequences

A shaped chart's title is drawn in the regular weight, since only that weight is bundled. Shaping costs a wasm load
(about 0.4 MB) the first time a Devanagari chart is drawn, and none before.
