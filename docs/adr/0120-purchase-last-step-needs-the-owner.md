# 0120. The last step of a purchase needs the owner's confirmation

- Status: accepted
- Code: `packages/core/src/computers/purchase-guard.ts` (`PurchaseGuard`, `purchaseConfirmed`, `PURCHASE_PASS_MS`, `confirmPurchaseTool`), `packages/core/src/computers/purchase-words.ts` (`finishes`, `isCheckout`, `purchaseScope`), `packages/adapters/src/bots/bot-computer.ts`, `apps/computer/bridge/page.ts` (`elementAt`)

## Context

Sites keep a saved card, so one click on "Place order" buys. Approval levels let the owner allow most actions without
asking; a purchase must not be one of them.

The first guard remembered the page as the bot last saw it and judged a tool call by that. The memory was empty after a
restart, stale after a desktop click, and could be written by the page's own text; and a press of Space or a "check" on
the same button was not judged at all.

## Decision

At every approval level, the bot's browser and desktop tools refuse a purchase's last step until the owner confirmed it
with confirm_purchase's card.

- The guard stands where every browser and desktop request leaves for the computer, so `browser_act`, `browser_steps`,
  `browser_run` and saved steps all pass it, one request at a time.
- Before any request that presses a control (a click, a check, a drag, Enter or Space), it asks the browser what that
  press lands on now: for a click, whatever is on top at that spot; for Enter in a field, the button its form presses;
  for a desktop key, whatever has the focus, in every page that shows on the screen. In the browser tools, when it
  cannot find out, nothing is done, and the step names the control that was judged, so the computer presses nothing
  else.
- A desktop key that presses goes in a request of its own, with only modifiers beside it (not `Tab+Return`), so the
  bot's own keys cannot move the focus between the read and the press.
- The address, the title and the control are read where the page's own scripts cannot change the answer.
- On any page, words that finish a purchase are held ("Place order", "Buy $4.99"). On a checkout page, a button is held
  unless its words plainly lead nowhere final ("Edit", "No thanks", "Continue to payment"), as are Enter in a field that
  names no such button, and anything without a name. Scripts do not run there at all. A page is a checkout by a part of
  its address, its host, its title, or a payment form on it.
- A confirmation counts for ten minutes on the host the browser was on when the bot asked, and on a host many shops
  share (Stripe, PayPal) only for that one checkout. The card names that host, not the one the bot gives.
- It ends early once the page says the order is placed or the bot leaves that shop's checkout. It survives a declined
  card and a bank's own page.
- One asked at an unclear button ("OK"), on the cart, or before any order button off a checkout does not cover a clear
  one ("Place order"), where the total may have changed.

## Consequences

Some harmless clicks on checkout pages ask for confirmation. Treating unnamed steps as safe, or letting an approval
level skip the guard, lets a bot buy with one click. Each press costs one more short request to the computer.

The guard covers the bot's browser and desktop tools. The bot's shell runs as the same user as its browser, so it is not
a barrier against a program the bot writes to drive the browser itself. Off a checkout page, a purchase button in words
the lists do not know is not held, nor is a script. The guard does not compare the item and total the owner saw with the
page. A computer image from before this change answers with the page's elements only, so what covers a button, the focus
and the tab on the screen are not seen there.
