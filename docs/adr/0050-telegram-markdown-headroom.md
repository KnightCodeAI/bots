# 0050. Telegram replies are split at 3,500 characters of Markdown, below Telegram's 4,096 limit

- Status: accepted
- Code: `packages/adapters/src/providers/messaging/telegram/index.ts` (`MARKDOWN_LIMIT`, `LIMIT`)

## Context

Telegram refuses a message longer than 4,096 characters. A reply is split as Markdown, then each piece is converted
to Telegram HTML. The conversion adds tags and escapes (`**a**` becomes `<b>a</b>`, `&` becomes `&amp;`), so a
4,096-character Markdown piece can become a longer HTML message that Telegram refuses.

## Decision

Split at 3,500 characters of Markdown (`MARKDOWN_LIMIT`), leaving room for the HTML to grow, and keep `LIMIT`
(4,096) only for the plain-text retry. We rejected splitting at 4,096 and measuring the HTML afterwards, which would
need a second split on HTML that can break tags.

## Consequences

Most pieces send as formatted HTML on the first try. A reply with very dense markup can still exceed the limit and
fall back to plain text. Raising `MARKDOWN_LIMIT` to 4,096 makes long formatted replies fail the HTML send and
arrive unformatted; no test checks this.
