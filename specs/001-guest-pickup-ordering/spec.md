# Feature Specification: Guest pickup ordering

**Feature Branch** `001-guest-pickup-ordering`  
**Created** 2026-12-02  
**Status** Reviewed for planning

**Input** A guest chooses an immediate pickup meal, reviews the exact price due at collection, finds out whether Mesa Tica accepted it, and keeps the confirmation and private tracking link. Guests using a keyboard or screen reader can determine the same outcome and take the same next action independently.

## User Scenarios & Testing

### Story 1 — Choose a meal within budget (A1–A2, P1)

A guest on a lunch break wants to know when pickup ordering is open and what lunch will cost. The cart is their selection until the restaurant accepts it.

**Independent test.** Start with the supplied menu and an empty cart. Compare dishes, build a meal, change a quantity, remove a dish, and close and reopen the browser.

1. Given the supplied menu, when the guest browses, they see Mesa Tica, its local hours and opening state, pickup-only service and payment at collection. Meals, Sides and Drinks appear in the supplied order. Each dish has its supplied name, description, CRC price and availability. Fish casado is visible at ₡5,000 and marked unavailable. It cannot be added.
2. Given one Chicken casado, one Cheese empanada and two Iced teas, the cart shows ₡7,900. Increasing tea to three yields ₡8,900. Removing the empanada from the original cart yields ₡6,500. Each row shows quantity, unit price and subtotal. Taxes are included and the total is the full amount due.
3. Given an editable quantity, entering zero, a negative, a fraction or text identifies the row and explains how to enter a positive whole number. The guest can correct it or explicitly remove the row. Invalid input cannot silently replace the last valid quantity, remove an item or proceed to checkout. Removing the final item shows an empty-cart message, disables submission and offers a route back to the menu.
4. Given two adds of Chicken casado and one of Iced tea, when the guest navigates away or reopens the same browser with local data intact and prices unchanged, they find two rows, quantities 2 and 1, and a ₡10,000 total.
5. Given a closed restaurant, when a guest with an ordinary cart returns, they can browse and edit it. New checkout is disabled. At 9:00 PM the supplied schedule shows the next day's opening at 10:00 AM with its weekday and local date when needed. An empty weekly schedule instead shows “Demo contact — not monitored” with demo-contact@example.invalid and omits a reopening time. An empty menu explicitly says ordering is unavailable.

### Story 2 — Commit to the reviewed price (A3, P1)

The guest needs to know that the restaurant received exactly the meal they chose. Seeing the total, pressing the button and receiving acceptance are distinct moments.

**Independent test.** Start with a reviewed cart during service. Run separate cases with the original menu, a changed price, a sold-out dish and a page left open across closing.

1. Given two Chicken casados and one Iced tea, the guest sees the two quantities, the ₡10,000 due at collection and the choice to place the order. Reviewing the cart creates zero tickets. After submission the guest sees progress while waiting for a response. If confirmation is lost, Story 3 applies. On acceptance, the guest sees the same meal and ₡10,000 total under the number and private link for one Received ticket. The purchased cart is cleared and the confirmation remains reachable. The guest orders without an account or supplying contact details.
2. Given the same reviewed meal, when the price of Chicken casado rises from ₡4,500 to ₡4,600 before acceptance, the original attempt creates zero orders. The correction identifies the dish and changed price, keeps both quantities and shows ₡10,200. Acceptance at that price requires a fresh, explicit submission after review. Repeat with a decrease and require the same review.
3. Given an earlier accepted chicken order and a second guest's reviewed chicken and tea, when chicken sells out, a fresh menu marks it unavailable. The second guest's submission creates zero orders and identifies the chicken for removal or replacement by the guest. The tea and quantities are retained. The earlier order keeps its accepted contents, price and status. If chicken becomes available again, the second guest may deliberately place a fresh order. The old rejection still stands.
4. Given a review before 9:00 PM, when the restaurant decides a **new** submission at 9:00 PM local time, the guest sees the closure and next opening, retains an editable cart and has no order. At exactly 10:00 AM local time a valid new submission is eligible. The guest's device time zone does not affect either decision.

### Story 3 — Find out what happened after confirmation is lost (A4, P1)

A missing response leaves the guest with a decision about a real meal and payment. Before choosing an action, the guest can tell that **Check order** looks up the recorded decision and **Retry safely** asks the restaurant to process the same reviewed meal again. Either action is available directly.

**Independent test.** Submit the ₡10,000 chicken-and-tea basket just before 9:00 PM and suppress the response. Reopen the same browser after closing with the original attempt saved. Set up each row separately. For a recorded acceptance or rejection, try each action directly. For an unresolved attempt, exercise the indicated action.

| Starting condition and action | What the guest sees and can safely do | Effect on tickets |
| --- | --- | --- |
| Accepted at 8:59 PM, confirmation lost | Both actions recover the original number, private link, accepted two rows and ₡10,000 total, even if the menu changed after acceptance. Show the order's current status. Keep the confirmation and clear the purchased cart. New checkout stays closed. | Exactly one restaurant ticket, including after simultaneous retries. |
| Definitively rejected before the response was lost | Either action returns the original correction, even if the dish or restaurant has since reopened. Explain the rejection, restore the cart for editing, and show current hours. After closing the guest can correct the basket now and place a fresh order during service. | Zero, permanently for this attempt. |
| Unresolved · Check order finds no final decision or cannot reach the service | Explain that the result is still unknown. Keep the basket pending and both recovery actions available. | The check creates zero tickets. The existing ticket count is unknown to the guest. |
| Unresolved · Retry safely after closing, and the restaurant can settle the original attempt | Honor any earlier recorded decision as above. If the restaurant establishes that the original attempt was never accepted and records rejection at closing time or later, show the closure correction and restore editing. | An earlier acceptance still has exactly one ticket. A definitive rejection has zero. |
| Unresolved · Retry safely, but no final decision reaches the guest | Keep the basket pending. The guest can wait, check, or retry the same attempt again. | The guest cannot infer a ticket count from a timeout. Repetition cannot create a duplicate. |

While pending, every submitted item, its quantity and the reviewed total remain visible and read-only across reload, including after closing. Browsing remains available. Edits and a second checkout stay unavailable until the outcome is known.

Also exercise a retry during service with the original attempt still undecided. If the reviewed terms are still valid, the retry can produce one acceptance. If the terms changed, show the correction and require fresh review. A read-only check in the same undecided state leaves it pending.

**Guest isolation.** Two guests submit the same meal from separate browsers. One attempt was accepted and the other definitively rejected. Recover each saved attempt. Only the first guest receives the accepted ticket and private link through recovery. The second receives their own correction and can edit their cart. The accepted attempt still has one ticket and the rejected attempt has zero.

**Restart with the original storage intact.** Repeat recovery for a known acceptance and a recorded rejection after the restaurant service restarts. The accepted attempt returns the same number, link and meal, with one ticket. The rejected attempt returns its original correction and has zero tickets. The operator’s wider shift-resumption drill belongs to restaurant operations.

### Story 4 — Keep proof of acceptance and a way back (A5, P1)

The guest needs a number to show at the counter and a private link to save before leaving. This applies equally to an immediate confirmation and one recovered later.

**Independent test.** Start with a known acceptance. Copy the link, repeat with copying unavailable, reload immediately, navigate away and back in the same tab, then exercise offline return and unavailable local saving.

1. Given a new acceptance, confirmation shows the number, accepted lines and total, Received status, payment at collection, and a way to view progress. Received and Preparing tell the guest to wait. Ready tells them to collect at the Mesa Tica pickup counter, show the number and pay at collection. A recovered Collected or Cancelled order shows its actual status and original details without a pickup or payment instruction. The receipt labels the accepted amount “Order total” throughout the order’s life. Once accepted, the items and price are fixed. Staff update preparation and pickup status and can cancel an active order.
2. Given a visible confirmation, successful “Copy tracking link” gives “Link copied” feedback. If copying fails, the link is selectable with manual-copy instructions. The guest can save it or bookmark the tracking page and is told that anyone holding the link can view this order. The pickup number alone grants no online access.
3. Given a reload immediately after acceptance or a return to the same tab with local data intact, the guest can still reach the confirmation and private link. The purchased cart stays empty and no order is submitted. Returning checks current status using the saved link. Until the check succeeds, show loading or label prior information as last known. Offline return keeps the link and clearly marks prior status and guidance as potentially stale, including Ready. Show only an actual successful check time. Clear the warning when a current read succeeds. If the service definitively rejects the saved link, the confirmation still shows the locally saved number, accepted meal and order total. Explain that this link cannot verify current progress and clear the previous status and its pickup or payment instructions.
4. Given that local saving fails at acceptance, the visible confirmation and copy/manual-copy actions stay usable. Explain that the guest must save the link before leaving. Preserve any still-available pending recovery information if the confirmation could not be retained.

### Edge Cases

- Recover a lost confirmation during service from the original pending basket. Recovery shows the accepted meal and clears the purchased basket. Only then does the guest start editing a new cart. Returning to the saved confirmation still shows the first meal, and the kitchen still has one ticket. Have the guest deliberately review and submit the same meal as a fresh order. On acceptance the kitchen has two distinct pickup numbers, each appearing once. Each private link opens its corresponding order. The guest’s new submission is what distinguishes the second meal.
- If a price change, removal, closure or competing decision occurs during submission, resolve the original outcome before declaring rejection. Current hours or menu values cannot revise an earlier acceptance or reopen a definitive rejection.
- Send a malformed checkout request for an attempt with a recorded acceptance or definitive rejection. Recover it with a valid request. Its result and ticket count must match the record before the malformed request. A subsequent valid new checkout can proceed normally during service.
- Repeat the journey using keyboard alone and with a screen reader. On invalid quantity, lost confirmation, each recovery outcome, failed copy and stale return, ask the guest what happened and have them perform the next safe action. Verify they can identify the affected item or order, including when the appropriate action is to wait.

## Requirements

### Functional Requirements

| ID | Required guest outcome | Acceptance coverage |
| --- | --- | --- |
| FR-01 | Show the English menu, prices in whole colones with ₡ and grouped thousands, availability, local hours, opening state, and pickup/payment policy. Keep unavailable dishes visible and prevent adding them. Use the scheduled next opening or labeled demo contact while closed. | Story 1.1, 1.5 |
| FR-02 | Keep one row per dish. Support positive whole quantities, explicit removal, actionable field errors, exact line subtotals and total. Keep an ordinary cart editable while closed and recoverable in the same browser with local data intact. Disable empty checkout. | Story 1.2–1.5 |
| FR-03 | Allow guest ordering without collecting a name, phone number, email or address. Before explicit submission show selected items, quantities, current prices, exact total due and pay-at-collection terms. Accept a new guest order only during restaurant-local service with a nonempty, valid, currently available selection at reviewed prices. No preparation estimate or later staff approval is implied. | Story 2.1–2.4 |
| FR-04 | Before accepting, recheck hours, known dishes, quantities, prices and availability. If correction is needed, create no order. Identify every affected choice, including removed dishes. Retain the cart, show the correction and require a new deliberate submission after review. A change in either price direction requires review. Never substitute, drop a line or reduce a quantity silently. | Stories 1.3, 2.2–2.4 |
| FR-05 | One accepted attempt yields exactly one Received order and a unique pickup number. Guest ordering issues its private tracking link with at least 128 bits of random entropy. Preserve accepted dish names, quantities, unit prices, subtotals and total. Repeated or simultaneous submissions of that attempt return the same order. A fresh intentional order has a distinct identity. | Stories 2.1, 2.3, 3 and Edge Cases |
| FR-06 | Keep recovery of the original attempt scoped to the guest’s saved ordering context and reviewed selection across navigation, reload and same-browser reopening while local data remains. While unresolved, show a read-only pending basket and keep both recovery actions available, even after closing. Recovery can disclose only this guest's attempt. | Story 3 recovery table and guest isolation |
| FR-07 | Checking never submits an order or decides a pending attempt. Retrying safely may be chosen directly and can submit only the original attempt under the current acceptance rules. Honor recorded acceptance or definitive rejection before applying rules for any new acceptance. Resolve competing acceptance before reporting rejection. Keep the basket pending whenever a final decision cannot be established, including when the installation cannot read its expected order data. | Story 3 and Edge Cases |
| FR-08 | After definitive rejection restore editing and explain the recorded correction. After known acceptance clear the purchased selection and show its confirmation. Retain confirmation and link before releasing the only saved route to recovery. Preserve recorded outcomes through a restaurant service restart with intact data. | Story 3 recovery table and restart scenario, Stories 4.1 and 4.3–4.4 |
| FR-09 | Show the original number, accepted meal and current status with matching guidance. Offer view progress, copy feedback, manual fallback, save/bookmark and privacy guidance. Omit payment and collection instructions for Collected and Cancelled. | Story 4.1–4.2 |
| FR-10 | Restore confirmation in the same tab without placing an order or restoring its cart. On return, check current status through the private link, distinguish last known information from current information and preserve the link on failure. If local saving fails, explain how to keep the link while it is visible. | Story 4.3–4.4 |
| FR-11 | Across A1–A5, support phone use, text scaling and reflow, readable contrast and usable targets. Give each control a meaningful label, visible keyboard focus and logical focus order. Describe states in words. Announce progress, corrections, recovery results, stale information and copy feedback to screen-reader users. Retain useful input and focus during updates. Respect reduced-motion preferences and, if translucency is used, transparency preferences. | Stories 1–4, accessibility exercise in Edge Cases and SC-03 |
| FR-12 | Apply the shared REQUEST check to the supported checkout formats. Reject malformed JSON with HTTP 400 where JSON is accepted and unsupported media types with HTTP 415 where JSON is required. For other supported formats, give an explicit correction for malformed input. Rejection discloses no protected data, creates no ticket, and leaves order history and the attempt’s recorded outcome intact. | Edge Cases and [REQUEST](../../context/acceptance.md) |

### Key Entities

- **Dish and weekly schedule.** The dish's current price and availability and the restaurant's local service interval determine what a guest can submit now.
- **Cart and reviewed attempt.** The cart is editable until a guest submits it. The attempt identifies the specific selection and total the guest authorized. Its decision can be pending, definitively rejected with a correction, or accepted as one order.
- **Accepted order and confirmation.** The order pairs fixed purchase details with a status that staff can advance. Its number identifies the meal at pickup. Its private link gives the holder read access to that order's guest-facing information.

## Success Criteria

### Measurable Outcomes

- **SC-01 — Price agreement.** Each worked cart and correction in Stories 1 and 2 displays the specified amount. For each deliberate acceptance, compare the review and guest confirmation with the staff ticket under the same pickup number. The item names, quantities, unit prices and order total agree, including after a later menu change.
- **SC-02 — Recovery integrity.** For every accepted attempt in Story 3, all checks and retries return the same number and link once the outcome is available, with exactly one restaurant ticket. Every definitive rejection creates zero tickets. Every unresolved case retains the original basket and both recovery actions. The proposed Q-SUBMISSION exercise samples 100 valid, repeated, lost-response and rejected cases. A single duplicate or acceptance of a definitively rejected attempt fails the requirement.
- **SC-03 — Equal decisions and actions.** Observe keyboard-only and screen-reader users exercise Stories 1–4. While the attempt is pending, ask what each recovery action would do and have the guest choose one without coaching. For each outcome in Story 3, record whether the guest recognized what was known, could tell whether the basket was editable, and could take the next safe action. Verify that every required action, including manually copying the link, is reachable and that feedback can be perceived in both modes.
- **SC-04 — Confirmation continuity.** Every return in Story 4 preserves access under the stated storage conditions. Each terminal-status case shows zero instructions to pay or collect. Returning, copying and saving create zero additional orders.
- **Proposed usability target (Q-USABILITY-ORDER).** Observe 10 first-time users ordering three items. Target at least 9 completing the order unaided within 3 minutes. Record completion, elapsed time and help needed.
- **Proposed performance target (Q-MENU).** Target 95% of menu loads finishing within 2 seconds on connections of at least 10 Mbps. Measure during a 15-minute lunch rush starting with 20 active tickets, 20 guests browsing or checking out, 20 tracking pages open and three staff sessions working the queue. Submit 30 distinct valid orders over the interval and verify each appears once. Record the environment and connection. These figures are targets and workload assumptions. No measurements or participant observations are claimed.

## Scope, assumptions and sources

- Mesa Tica is one fictional pickup counter. Use the supplied nine-dish menu, in its listed group and dish order, and the daily interval from 10:00 AM inclusive to 9:00 PM exclusive in America/Costa_Rica. Orders are immediate. The price already includes taxes and there are no checkout fees. [Restaurant and menu](../../context/restaurant-and-menu.md)
- A1–A5 end with keeping the confirmation and handing off its private link. Operator availability controls, staff fulfillment, and later opening the saved link to follow preparation belong to their respective features. A5 depends on the private status read for a same-tab return. Same-browser recovery requires the original saved attempt. There is no cross-device cart or order-number lookup if the guest loses the link and clears local data. [User stories](../../context/user-stories.md) · [Product specification](../../context/product-specification.md)
- **Source reconciliation.** The guest guidance says checkout is disabled while closed and explicitly preserves pending recovery after closing. A3 applies current hours and menu rules to a new acceptance. A4 returns the recorded result of the original attempt first. Thus both recovery actions remain available after 9:00 PM. No unresolved conflict changes what the guest can do. [Guest guidance](../../context/experience.md) · [Ordering checks and benchmarks](../../context/acceptance.md)
- The story-to-check mapping identifies separate decisions for checkout, recovery and keeping confirmation. The confirmation return uses the same private read and freshness rules as tracking. [Traceability](../../design/traceability.md) · [Checkout](../../design/diagrams/A3-checkout.mmd) · [Submission recovery](../../design/diagrams/A4-submission-recovery.mmd) · [Confirmation and link](../../design/diagrams/A5-confirmation-link.mmd)
