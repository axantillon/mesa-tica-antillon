# Feature Specification — Private pickup-order tracking

**Feature branch** `003-private-tracking`  
**Created** 2026-12-03  
**Status** Draft for review  
**Input** A guest opens a saved Mesa Tica link to recognize their meal, see when its status was last confirmed and decide whether to wait, go to the counter or consider pickup finished.

## User Scenarios & Testing

### User Story 1 — Recognize my order from the saved link (C1, P1)

Helen opens her saved link on another phone. She can tell which meal the restaurant accepted without signing in. The number she shows at pickup identifies the same meal.

**Why this priority matters.** Every pickup decision depends on recognizing the right ticket and seeing only the information its holder may read.

**Independent test.** Use two accepted orders with similar meals and distinct links and numbers. In a browser that placed neither order, compare each link’s summary with its guest confirmation.

1. **Given** Helen ordered two Chicken casados at ₡4,500 each and one Iced tea at ₡1,000, **when** she opens her link, **then** she sees her original number, restaurant-local submission time, both quantities and unit prices, subtotals of ₡9,000 and ₡1,000, and the ₡10,000 total. She sees the recorded status with its matching guidance. Repricing or removing a dish after acceptance leaves this summary intact.
2. **Given** someone holds Helen’s link, **when** they open it on another device, including after collection or cancellation, **then** they can read this same order without an account, installation or access to the original browser. The page explains that anyone with the link can view this order and that the holder should keep it private.
3. **Given** a missing or invalid link, or a pickup number alone, **when** someone tries to view an order, **then** they see “Check the full saved link.” The page clears any previously displayed order details and gives no clue whether a guessed number belongs to an order. There is no search or directory.
4. **Given** only Helen’s link, **when** its holder requests another ticket, staff detail or history, or tries to edit, cancel or advance an order directly, **then** they gain no such access. Neither order changes. The guest view and public errors disclose no employee identity, account details or internal history.

### User Story 2 — Know how current my information is (C2, P1)

Helen leaves the page open while the kitchen works. She can tell the difference between a confirmed status, an earlier check and a check that has never succeeded.

**Why this priority matters.** A stale Ready message can send Helen to the counter after someone has already collected her meal.

**Independent test.** Open a valid link, interrupt checks before and after the first success, change the recorded status, then restore service. Deliver an older Ready result after a newer Collected result.

| Case | What the guest observes |
|---|---|
| First check in progress, then a timeout | The page first indicates that it is checking. On failure it says updates are unavailable and that it will check again. There is no confirmed status, pickup or payment instruction, or successful check time. The failure does not invalidate the link. |
| Successful check, then normal progress | The page shows the status, matching next step and last successful check time together. A saved staff change appears automatically while the page is open. A successful current check of an unchanged status updates the check time even if the restaurant last changed the order much earlier. |
| Later check fails | The last known status, its guidance and its successful check time stay together. A warning beside them says the information may be out of date. This applies to every status. If the last check showed Ready, someone reading or hearing the page can tell that the meal was ready at that check and that readiness now is unknown. The earlier collection and payment instructions remain identifiable as last known. |
| Connection returns while the service is still unavailable | Automatic checking continues. Reconnection, a pending check or a further failure leaves the warning and earlier time in place. A successful current check shows the confirmed status, its guidance and new check time together and clears the warning, even if the status stayed the same. |
| Older Ready result arrives after Collected | The page keeps Collected, its handoff guidance and the time of the check that confirmed it. No pickup or payment prompt appears or is announced. If a failure had added a stale warning since that check, the older result also leaves that warning in place. |

### User Story 3 — Decide what to do about pickup and payment (C3, P1)

Helen needs an answer she can act on, including when she reads the page with a screen reader or navigates with a keyboard.

**Why this priority matters.** The same accepted total remains visible before and after handoff. Only the recorded status tells Helen whether to bring payment and collect the meal now.

**Independent test.** Keep the guest’s link open as staff record progress. At Ready, ask the guest where to go, which number to show and when to pay. After staff record handoff, ask whether tracking directs them to collect or pay again. On a separately cancelled order, ask what happened and why. Compare the guest’s answers with the recorded ticket and the guidance below.

| Given the recorded status | When the guest reads or hears the guidance, they can determine |
|---|---|
| Received | The restaurant received the order. Wait for Ready. Payment is due at collection. There is nothing to collect or pay now. |
| Preparing | The kitchen is preparing the meal. Keep waiting for Ready. Payment is due at collection. |
| Ready | “Collect at the Mesa Tica pickup counter. Show your order number and pay at collection.” Display this order’s pickup number with the instruction. |
| Collected | The meal has been handed over. Pickup is finished. Retain the accepted summary and omit any instruction to collect or pay again. |
| Cancelled | The restaurant cancelled the order. There is no meal to collect. Show the exact confirmed cancellation reason and `demo-contact@example.invalid` labeled “Demo contact — not monitored.” Retain the accepted summary and omit collection and payment instructions. |

**Accessible decision.** While the guest is reading or has keyboard focus on a control, a status change, failed check or recovery leaves focus in place. Meaningful changes are announced in words. A guest can find the order number, status, guidance, warning and check time independently, including on a phone with enlarged text. On an initial failure they can determine that no status has been confirmed.

### Edge Cases

- A guest moves from order A’s tracking page to order B’s saved link. From the switch onward, only B’s information may be shown or announced. If B’s first check times out, it has no confirmed status or check time. A’s previously displayed summary and any late result for A must stay off B’s page.
- Staff can finish an order after closing. The saved link continues to show the recorded state after closing and after a service restart with the order data intact.
- A cancellation draft exists while the order is Preparing. The guest sees Preparing and the instruction to wait. Only a recorded cancellation exposes its reason, together with Cancelled guidance.

## Requirements

### Functional Requirements

| ID | Required behavior | Acceptance reference |
|---|---|---|
| FR-01 | Opening the full private link must grant its holder read-only access to exactly one order across browsers and devices, including in either final status. Explain link privacy. A pickup number alone must grant no online access. | Story 1.2–1.4 |
| FR-02 | A missing or definitively invalid link must yield a generic instruction to check the full link and disclose zero order details. If a timeout or service failure prevents checking the link, including when expected restaurant data is missing, report unavailable updates. Apply Story 2’s first-load or stale-view behavior until the link can be checked. | Story 1.3 and Story 2 |
| FR-03 | Every successful current read must supply the accepted number, submission time, item names, quantities, unit prices, subtotals, total, status and matching guidance for the same order together. Preserve accepted values across menu changes. Display prices in whole CRC with ₡ and grouped thousands. | Story 1.1 and Story 3 |
| FR-04 | Guest access must exclude staff identities, accounts, internal history, draft reasons and all write permissions, including when the holder attempts access outside page controls. Public errors must also withhold credentials, private links and internal diagnostics. | Story 1.4 and Edge Cases |
| FR-05 | Check automatically while the page is open, including after failure, without manual reload or notification permission. Identify loading and the time of the most recent successful current check separately from submission time or staff change time. | Story 2 |
| FR-06 | After a later failure, keep status, instructions and time visible as last known. Clear the warning only after a successful current check for this link. Disregard older results in full, including their effect on announcements, check time and warning. | Story 2 and Edge Cases |
| FR-07 | Give the pickup and payment guidance in Story 3 for all five states. Show the number at Ready and exact confirmed reason and labeled demo contact at Cancelled. Keep the accepted total visible through final states without prompting payment or asserting a payment record. | Story 3 and Edge Cases |
| FR-08 | On phone and desktop browsers, use English text, readable contrast, labeled controls, visible focus and usable targets. Status, errors, recovery and next steps must be understandable without color and available to a screen reader. Support keyboard navigation and text scaling with reflow. Preserve focus and active input during updates. Honor reduced motion and applicable transparency preferences. | Story 3 accessible decision and SC-03 |

### Key Entities

- **Accepted order.** One guest meal with a stable pickup number, submission time, accepted lines and total. It has one recorded fulfillment status and, if cancelled, one confirmed customer-facing reason.
- **Private tracking link.** The saved address that authorizes reading this order’s guest summary. The pickup number is the identifier staff match at the counter.
- **Last successful check.** The time the guest’s page last confirmed current information for the order at the open link.

## Success Criteria

### Measurable Outcomes

| ID | Review or measurement condition | Expected outcome |
|---|---|---|
| SC-01 | Compare the two orders in Story 1 on a second device. Check both final states, missing and invalid links, a guessed number and access beyond the guest view. | Each valid link shows exactly its own accepted summary. Unauthorized reads disclose zero protected details. Guest actions produce zero changes. |
| SC-02 | Check guidance for each of the five recorded states. Exercise the freshness cases in Story 2, including a stale Ready check that recovers to Ready and a late Ready result after Collected. | Every displayed status, instruction and check time matches the last successful current check. Every stale view is labeled. The delayed Ready result causes zero repeated pickup or payment prompts. |
| SC-03 | Observe keyboard-only and screen-reader users opening the link, following a change, encountering initial and later failures, and recovering. Check focus, announcements, scaling and reflow, contrast, targets and applicable display preferences. | In each case the guest can independently identify the meal when available, the status or uncertainty, how current the information is, and the appropriate next action. Record any missed announcement, wrong decision or assistance. |
| Q-TRACKING — proposed target | During a 15-minute lunch rush, start with 20 active tickets. Keep 20 guests browsing or checking out, 20 tracking pages open and three staff sessions working the queue. Submit 30 distinct valid orders across the interval and verify each appears once. Record environment and connection conditions. | On functioning connections, 95% of saved staff status changes appear on the open tracking page within 5 seconds of being saved. With the tracking service available, restore the guest’s connection. The target is to obtain current order information and clear the warning within 5 seconds of reconnection. If the read still fails, keep the warning visible and the last successful check time unchanged. |
| Q-USABILITY-TRACKING — proposed target | Give 10 people with basic smartphone skills a saved link on a phone. Across the exercise include orders where the right decision is to wait, collect, or recognize pickup has ended. Time from opening the link until each person identifies the status and says whether to collect. Record the assigned status, time, answer and any assistance. | At least 9 of 10 answer both questions correctly, unaided, within 15 seconds. |

These are acceptance exercises and proposed benchmarks. Timing and guest understanding require measurement and observation.

## Assumptions

- Guest ordering supplies the saved private link with at least 128 bits of random entropy, the pickup number and the accepted meal. This feature begins when the guest opens the link. Checkout, saving the confirmation and lost-link recovery are outside its scope.
- Staff fulfillment supplies the recorded status and exact confirmed cancellation reason. Staff record collection after handoff. Payment occurs at the counter and is not tracked separately. Restaurant configuration supplies the pickup wording, restaurant-local time zone and labeled demo contact. [Restaurant details](../../context/restaurant-and-menu.md)
- Tracking covers the open browser page. It adds no guest editing or cancellation, online payment, preparation estimate or off-page notification. [C1–C3 stories](../../context/user-stories.md) · [Product scope](../../context/product-specification.md)
- Review C1 and ACCESS against Story 1, C2 against Story 2, and C3 and EXPERIENCE against Story 3. The design index maps each decision to its diagram. [Acceptance checks and benchmarks](../../context/acceptance.md) · [Guest guidance](../../context/experience.md) · [Traceability](../../design/traceability.md) · [Private read](../../design/diagrams/C1-private-summary.mmd) · [Refresh](../../design/diagrams/C2-tracking-refresh.mmd) · [Pickup guidance](../../design/diagrams/C3-instructions.mmd)
