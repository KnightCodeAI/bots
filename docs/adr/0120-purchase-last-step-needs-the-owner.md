# 0120. The last step of a purchase needs the owner's confirmation

- Status: accepted
- Code: `packages/core/src/computers/purchase-guard.ts` (`purchaseStep`, `purchaseConfirmed`, `PURCHASE_PASS_MS`, `confirmPurchaseTool`)

## Context

Sites keep a saved card, so one click on "Place order" buys. Approval levels let the owner allow most actions without
asking; a purchase must not be one of them.

## Decision

At every approval level, the bot's browser and desktop refuse a purchase's last step until the owner confirmed that
purchase (confirm_purchase's card, or buy's passkey) within the last ten minutes. The guard reads the named control's
words from the page as the bot last saw it. A step it cannot name on a checkout page (a desktop click by point, Enter,
a page script that clicks or submits) counts as the last step.

## Consequences

Some harmless clicks on checkout pages ask for confirmation. Treating unnamed steps as safe, or letting an approval
level skip the guard, lets a bot buy with one click.
