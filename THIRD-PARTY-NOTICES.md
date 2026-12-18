# Third-party notices

Code in this repository that comes from other projects, with the terms it is used under. Each file holding such code
names its source in a header comment.

## Gravity UI icons

https://github.com/gravity-ui/icons, Copyright (c) 2022 YANDEX LLC, MIT License. The message bar's glyphs in
`packages/ui/src/features/chat/ComposerGlyphs.tsx` use its shapes.

## pstack

https://github.com/cursor/plugins/tree/main/pstack, Copyright (c) 2026 Lauren Tan, MIT License. The skills
`correct`, `blast-radius`, `create-verification-skill` and `maintain-verification-skill` under `.agents/skills` are
its skills, with paths changed to this repository's and references to skills not copied here removed. The keep rules
in `.agents/skills/delete-comment/reviewer.md` come from its `no-comments` skill and `comment-sicko` agent.

## bklit ui

https://github.com/bklit/bklit-ui, MIT License. No code is copied. The usage card in
`packages/ui/src/features/usage/UsageChart.tsx` follows the look of its stat cards and bar charts: a headline that becomes
the day pointed at, a trend badge, rounded bars that grow in, the other bars fading while one is pointed at, and dashed
guides.

## Bricolage Grotesque, Caveat and Libre Franklin

https://github.com/ateliertriay/bricolage, Copyright 2022 The Bricolage Grotesque Project Authors;
https://github.com/googlefonts/caveat, Copyright 2014 The Caveat Project Authors; and
https://github.com/googlefonts/Libre-Franklin, Copyright 2020 The Libre Franklin Project Authors. SIL Open Font
License 1.1, in `apps/site/assets/fonts/OFL.txt`. The two `.woff2` files there are Google Fonts' Latin files cut to the
styles the site uses, with `fonttools varLib.instancer <file> wght=760 wdth=94` (Bricolage Grotesque) and `wght=600`
(Caveat).
