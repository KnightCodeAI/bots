# 0120. The last step of a purchase needs the owner's confirmation

- Status: accepted
- Code: `packages/core/src/computers/purchase-guard.ts` (`purchaseStep`, `purchaseConfirmed`, `PURCHASE_PASS_MS`, `confirmPurchaseTool`)

## Context

Sites keep a saved card, so one click on "Place order" buys. Approval levels let the owner allow most actions without
asking; a purchase must not be one of them.

## Decision

At every approval level, the bot's browser and desktop refuse a purchase's last step until the owner confirmed that
purchase (confirm_purchase's card, or buy's passkey) within the last ten minutes. The guard reads the named control's
words from the page as the bot last saw it, and reads the page itself when the bot has not seen one since it was
loaded. On a checkout page every button counts as the last step unless its words plainly lead nowhere final ("Edit",
"Apply", "Continue to payment"), so "Subscribe" and a label in another language are held. A step it cannot name there (a
button with no label, a desktop click by point, Enter, a page script that clicks or submits) counts too.

A confirmation counts only on the host the browser was on when the bot asked, as the server saw it, not as the bot wrote
it. It stays good for the ten minutes, because a card may be declined or the shop may add a second "Pay" step.

## Consequences

Some harmless clicks on checkout pages ask for confirmation, and a bot that asks on the shop's page must ask again when
payment moves to another host. Treating unnamed steps as safe, or letting an approval
level skip the guard, lets a bot buy with one click.
