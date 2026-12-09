# 0083. Each bot's page has one lasting DevTools session that watches dialogs

- Status: accepted
- Code: `apps/computer/bridge/browser.ts` (`lasting`, `pageSession`), `apps/computer/bridge/page.ts` (`watchDialogs`,
  `pageRequest` dialog branch)

## Context

A JavaScript dialog (alert, confirm, prompt, leave-this-page) stops the page's scripts, so every later DevTools call
on the page waits. Chrome reports `Page.javascriptDialogOpening` only to sessions that had page events on before the
dialog opened, and a session opened while a dialog shows is not told about it and may not be able to answer it.

## Decision

`pageSession` keeps one DevTools session per bot on its current page, opened with `Page.enable` and `watchDialogs`
from the start, and reopened when the page, Chrome or the socket changes. Every request goes through it, so an open
dialog is known and answered on the session that saw it. A dialog request still sends
`Page.handleJavaScriptDialog` even when no opening was seen, since a timer may have raised it before the session
watched.

Rejected: a fresh short session per request, which is simpler but loses dialogs and leaves the bot's turn hanging.

## Consequences

Dialogs are reported and answered reliably. Replacing the lasting session with per-request sessions, or enabling
page events after other work, brings back hangs on pages with dialogs; only the live browser check covers it.
