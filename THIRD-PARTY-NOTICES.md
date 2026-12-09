# Third-party notices

Code in this repository that comes from other projects, with the terms it is used under. Each file holding such code
names its source in a header comment.

## dusk bot

Source: https://github.com/DuskBotAI/duskbot. Copyright 2026 dusk bot.

dusk bot is published under the PolyForm Noncommercial License 1.0.0. Its maintainer gave KnightCode permission to use
its code in KnightCode Bots, with credit. Parts adapted from it:

| File here | From |
| --- | --- |
| `packages/bots-core/src/voice/speech-text.ts` | `server/tts/speech-text.ts` |
| `packages/bots-core/src/routines/chain.ts` | `server/routine-chain.ts` |
| `packages/bots-core/src/bots/argument-repair.ts` | `server/tool-argument-repair.ts` |
| `packages/bots-core/src/threads/repeat-bubbles.ts` | `server/repeat-bubbles.ts` |
| `packages/bots-core/src/routines/watch.ts` | `server/routine-probe.ts`, `server/wait-probes.ts` |
| `packages/bots-ui/src/routines/WhenPicker.tsx` | `src/components/routines/RoutineForm.tsx`, `src/lib/routine-when.ts` |
| `packages/bots-ui/src/routines/RoutineEditor.tsx` (the short form) | `src/components/routines/RoutineForm.tsx` |
| `packages/bots-ui/src/shell/PaneAdvanced.tsx` (layout) | `src/components/bot-panel/AdvancedTab.tsx` |
| `packages/bots-ui/src/chat/BotIntro.tsx` (the first question) | `src/components/SetupOffer.tsx`, `server/initial-greeting.ts` |
| `packages/bots-adapters/src/voice/live-call.ts` | `server/live-call.ts` |
| `packages/bots-adapters/src/voice/live-calls.ts` | `server/live-call-controller.ts` |
| `packages/bots-ui/src/chat/voice/LiveCallBar.tsx` | `src/lib/live-call-media.ts` |
| `packages/bots-adapters/src/voice/providers.ts` | `server/tts/*.ts`, `electron/voice-providers.mjs` |
| `packages/bots-ui/src/chat/voice/recorder.ts` | `src/lib/fish-speech.ts` |
| `packages/bots-ui/src/chat/voice/VoiceStrip.tsx` | `src/components/ComposerVoiceStrip.tsx` |
| `packages/bots-ui/src/chat/voice/VoiceCallBar.tsx` (layout) | `src/components/VoiceCallBar.tsx` |
| `packages/bots-ui/src/settings/Account.tsx` (the General settings, not their look) | `src/components/AppSettingsRows.tsx` |
| `packages/bots-core/src/threads/quick-updates.ts` | `server/turn-beats.ts` |
| `packages/bots-core/src/bots/talking.ts` | `server/reply-habits.ts`, `server/prompts/talking-style/*.md` |
| `packages/bots-ui/src/chat/voice/turns.ts` | `src/lib/voice-call/turn-end.ts`, `src/lib/voice-call/vad.ts` |
| `packages/bots-ui/src/chat/voice/call.ts` (talking over, spoken approvals) | `src/lib/voice-call/session.ts` |
| `packages/bots-core/src/bots/quick-to-answer.ts` (the 20-second wait) | `server/first-reply-rescue.ts` |
| `packages/bots-core/src/vault/secret-failure.ts` | `server/secret-failure.ts` |
| `packages/bots-core/src/computers/site-routes.ts` | `server/host/site-block-ladder.ts` |
| `apps/bots/computer/bridge/page.ts` (`blockOf`) | `server/browser/cdp/settle.ts` |
| `packages/bots-adapters/src/bots/owner-cards.ts` (the check watch) | `server/host/human-check-watch.ts` |
| `packages/bots-ui/src/chat/composer-wrap.ts` | `src/components/composer-wrap.ts` |
| `packages/bots-ui/src/chat/ComposerGlyphs.tsx` | `src/icons/gravity.ts` (Gravity UI icons, Copyright (c) 2022 YANDEX LLC, MIT License), `src/icons/drawn.tsx` (the soundwave) |
| `packages/bots-ui/src/chat/chat.css` (the message bar's buttons and spring) | `src/components/composer-simple.ts`, `src/styles/composer.css` |
| `packages/bots-ui/src/chat/rich/reply-pieces.ts` | `src/lib/formatted-reply.ts`, `src/components/chat-bubble.ts` (`emojiOnly`) |
| `packages/bots-ui/src/chat/chat.css` (a reply's prose and its table cards) | `src/components/chat.css`, `src/components/RichTable.tsx` |

The message bar's layout (a small mic beside the round button, which is the call's soundwave while the box is empty
and Send once something is typed, and Done and Discard while listening) follows dusk bot's
`src/components/Composer.tsx`, and a voice call's turn-taking follows its "Take turns" calls.

## bklit ui

https://github.com/bklit/bklit-ui, MIT License. No code is copied. The usage card in
`packages/bots-ui/src/usage/UsageChart.tsx` follows the look of its stat cards and bar charts: a headline that becomes
the day pointed at, a trend badge, rounded bars that grow in, the other bars fading while one is pointed at, and dashed
guides.
