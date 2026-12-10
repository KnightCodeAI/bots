# 0085. Filled secrets and card forms stay out of what the bot can read or run

- Status: accepted
- Code: `apps/computer/bridge/page.ts` (`PAYMENT_HOSTS`, `filledDocuments`, `snapshot`, `pageAction` cases
  `evaluate` and `fill`)

## Context

The bot fills logins from the vault without seeing the values, and pays through `fill_card`. But the page it works
in can be read (snapshots), photographed (screenshots) and scripted (`evaluate`). Any of those could hand a filled
password or a card number back to the model.

## Decision

- A field is masked (`data-kb-masked`, `-webkit-text-security: disc`, emptied) before the secret is inserted, so no
  screenshot can catch it.
- Snapshots read `innerText`, which excludes form values, so filled secrets never show in text.
- No script runs on a page that has a masked field, or on the document a login was last filled on, until the page
  loads a new document: a multi-step sign-in may swap the masked field out while the value stays in the page's
  memory.
- Frames from payment providers (`PAYMENT_HOSTS`: Stripe, Braintree, Adyen, PayPal, Checkout.com, Square, Klarna)
  are only named in a snapshot, never read or acted in; cards go in through `fill_card`.

Rejected: blocking scripts only while a masked field exists (leaks after a step swap) and reading or typing into card
frames (puts card data in the model's context).

## Consequences

The model never sees a secret through the page. Switching snapshots to read input values, masking after inserting,
allowing scripts once the masked field is gone, or removing a payment host from the list leaks secrets; no unit test
guards these.
