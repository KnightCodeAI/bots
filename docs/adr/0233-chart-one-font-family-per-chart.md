# 0233. A chart picture is drawn in one bundled font family that holds every character it shows

- Status: superseded by 0234
- Code: `packages/adapters/src/channels/charts.ts` (`FONTS`, `UNSHAPED`, `chartFont`, `cmapRanges`),
  `packages/core/src/channels/chart-svg.ts` (`chartCodes`)

## Context

Charts sent to chat apps are drawn by resvg with fonts passed in as buffers. When the first font lacks a glyph, resvg
shapes the text again with another font and copies the missing glyphs over, but only when both shapings give the same
number of glyphs. Arabic and Devanagari never do, so a legend such as "الشمال: 3" drew its digits, or its letters, as
empty boxes when Arabic and Latin came from different font files. resvg also misplaces Devanagari vowel signs with
every font tried (Noto Sans and Noto Sans Devanagari, resvg-wasm 2.6.2 and 2.7.0-alpha.2): "सार" is drawn without
its "ा", where Chromium draws the same font correctly.

## Decision

- Each chart is drawn in the first family of `FONTS` that holds every character it can show (`chartCodes`: its title,
  labels, series names, digits and the punctuation the drawing adds), and only that family's files that hold some of
  them are loaded: Libre Franklin, then Noto Sans (Greek), Noto Sans Arabic, Noto Sans SC (Chinese, Japanese kana and
  kanji) and Noto Sans KR (Hangul).
- Families split by Unicode range (the `@fontsource` packages) are used only for scripts whose shaping keeps one glyph
  per character, so resvg's fallback between their files works. Arabic comes as one whole font file, whose `cmap` says
  what it holds.
- Indic scripts (`UNSHAPED`) count as held by no font, so such a chart is sent as text, as before.
- A chart that needs two families, such as Chinese and Korean together, is sent as text.

## Consequences

Japanese is drawn with Chinese glyph shapes for the kanji the two share. Adding a script means adding a family whose
one file, or whose files without complex shaping, cover it; drawing Devanagari needs a shaper other than resvg's, for
example shaping with HarfBuzz and drawing the glyph outlines as paths.
