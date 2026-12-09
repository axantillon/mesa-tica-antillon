# Tasks for the guest ordering refresh

## Phase 1. Baseline

- [ ] T001 Capture the submitted menu, cart, and order review on phone and desktop using a local fixture. Record the layout issues and how the cart behaves before the first add, after the last add on a long page, and at review. Run the repo lint and type checks to establish the baseline.

## Phase 2. Implementation

- [ ] T002 Define the shared typography, spacing, colors, and control states in src/components/ui/. Apply them in src/app/page.tsx and src/ordering/menu-client.tsx. Prioritize dish names, prices, available actions, and the open or closed state. Keep required hours, location, and demo disclosures readable.
- [ ] T003 Implement the header cart state and access after scrolling in src/app/layout.tsx and src/ordering/. Show total quantities from the saved editable basket. Announce successful additions without moving focus. Reconcile quantity edits, removal, reload, another tab, empty state, and pending submission. Avoid a second screen-reader announcement for the same add. Avoid showing zero during initial loading or a read failure. Make keyboard focus visible around any fixed interface.
- [ ] T004 Apply the shared hierarchy to src/ordering/cart.tsx, src/ordering/review.tsx, and the meal and correction summaries. Group each dish's quantity, price, subtotal, and removal. Keep the exact total due at pickup and the final action together. Surface the affected row and next action when price or availability changes.

## Phase 3. Verification

- [ ] T005 Exercise tests/e2e/menu-cart.spec.ts and tests/e2e/checkout.spec.ts. Extend coverage for the cart count and access after scrolling if the existing assertions miss them. Add two meals and a drink in separate menu sections, verify three items, change quantities, reload, remove items to empty, and place a reviewed order in a separate scenario. Check sold-out and changed-price outcomes.
- [ ] T006 Run lint and type checks. Compare screenshots at 390 px and desktop against the submitted baseline. Check 320 px for reflow and for obscured controls. Record which shared SDK controls were reused or extended and why any touched control stays native. Walk the menu, cart, and review with a keyboard, including the last dish and any fixed cart action. Record what was observed and which checks still require assistive technology or a participant.
