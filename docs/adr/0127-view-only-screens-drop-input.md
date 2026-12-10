# 0127. A view screen's input is dropped, not refused by closing

- Status: accepted
- Code: `packages/core/src/computers/screens.ts` (`ViewOnlyFilter.feed`, `ScreenMode`)

## Context

View and control are separate screen capabilities; a view connection's input must never reach the computer. The
filter parses the viewer's RFB stream (RFC 6143): the handshake passes, then only whole pixel requests
(SetPixelFormat, SetEncodings, FramebufferUpdateRequest). The owner can take and hand back control on one live screen.
Example: the owner presses Stop and clicks once more before the page updates; that click arrives with input off.

## Decision

Key, pointer and clipboard messages pass only while `allowInput` (the owner holds control) and are dropped otherwise;
the connection stays open. Any other unknown message is a violation and closes it.

## Consequences

Switching control needs no reconnect. Closing on input instead would end the stream on a stray click after Stop;
letting input through in view mode gives a viewer control.
