# Feature Specification — Restaurant setup and shift operation

**Feature branch** `004-restaurant-operations`  
**Created** 2026-12-03  
**Status** Draft for review  
**Input** An operator brings Mesa Tica into service, keeps dish availability accurate during pickup, and decides whether the kitchen can resume after an interruption.

## User Scenarios & Testing

### User Story 1 — Open the restaurant for its first shift (SETUP, RUN, P1)

A reviewer with a fresh local checkout needs to open the supplied menu and sign in as either of two employees. The operator must also be able to repeat setup on a working installation without losing the kitchen’s work.

**Why this matters.** The same instructions may be followed before the first order or after many orders. A restaurant can legitimately have zero orders before its first sale. Its configured menu and staff access must still be there the next time it starts.

**Independent test.** Follow the local instructions unaided, using the safe defaults. Then run with a nondefault listen address, port and durable data location. Use the configured address to open the app, create a ticket there through guest checkout and use that storage for the repeat-setup check.

1. **First setup.** With a deliberately new local installation, the reviewer can complete the documented noninteractive setup and obtain local staff access without a hosted account, external-service credentials, purchased assets or passwords committed to the repository. From the run instructions they can open the guest menu and staff sign-in. Before placing a test order, restart with the same storage. The supplied menu and existing staff sign-ins still work, and a current All queue shows zero orders.
2. **Supplied restaurant.** The guest sees fictional Mesa Tica, its pickup counter, pay-at-collection instructions and the supplied demo contact labeled “Demo contact — not monitored.” Compare the English menu with the supplied restaurant configuration, including categories and order, dish descriptions, whole-colón prices and initial availability. Sold-out dishes remain visible. The displayed schedule uses the restaurant’s configured hours and time zone.
3. **Distinguishable staff.** Two provisioned employees can each sign in, perform the same permitted fulfillment actions and sign out. On a test order created after setup, the first marks Preparing and the second marks Ready. Staff detail identifies the correct employee and restaurant-local time for each change.
4. **Repeat setup.** Mark Chicken casado sold out after accepting the test order. Record the restaurant settings, menu, employees, ticket, original checkout result, private link and staff history. Repeat setup against that installation. Both employees can sign in with their existing credentials. The restaurant has the same settings, one entry per dish and the current sold-out setting. The same ticket has its accepted meal, status and attributed history. Reopening the saved confirmation or its private link still leads to that ticket. The All queue has the same orders.

### User Story 2 — Sell out a dish and bring it back (A1-AVAILABILITY, P1)

The kitchen has enough chicken for the meal it already accepted. The operator needs to stop promising chicken to other guests until it becomes available again.

**Why this matters.** A guest reviewing a basket and an employee preparing an accepted meal rely on different commitments.

**Independent test.** During posted hours, accept one Chicken casado at ₡4,500. In a second browser, review one Chicken casado and one Iced tea (₡5,500). Leave checkout open. Use the documented operator command for each setting.

| Action | What the reviewer can observe |
|---|---|
| Set Chicken casado to sold out twice. | Each successful invocation names Chicken casado and confirms sold out. On the next menu read the dish remains visible at ₡4,500, marked unavailable, and cannot be added. Other dishes retain their settings. |
| Submit the basket reviewed before the change. | The guest receives a correction identifying Chicken casado, sees both original quantities including the tea, and can edit the basket. The attempt creates zero orders. Only a fresh explicit submission can accept a corrected selection. |
| Open the already accepted kitchen ticket. | Its number, accepted chicken, quantity, price, total, status and history are intact. Staff can prepare and hand over that meal using the normal fulfillment actions. |
| Restart with intact storage, then restore availability. | The first menu read still shows chicken sold out. Set it available twice. Each confirmation names the dish and its available state. A fresh menu shows the dish can be added again. Restoring availability creates no ticket. |
| Retry the rejected checkout after restoration. | The guest gets the original correction and the kitchen receives zero tickets from that attempt. During posted hours, deliberately review and submit a fresh selection containing that same dish. Staff see exactly one new ticket for the fresh checkout. |

### User Story 3 — Decide whether the shift can resume (RUN, P1)

During posted hours, staff lose contact with the restaurant service. The operator needs evidence that the kitchen can finish a meal already promised and accept the next guest’s order.

**Why this matters.** A responding menu can coexist with a missing ticket, a broken tracking link or a checkout that never reaches the kitchen.

**Independent test.** Use isolated test orders during configured hours. Submit a two-item checkout. In the test setup, retain the accepted number and private link for comparison and withhold the confirmation from the ordering browser. That browser keeps the original attempt pending. Have an employee mark the ticket Preparing and independently open the retained link to verify it shows Preparing before the interruption. Record the number, local submission time, accepted names, quantities, unit prices, subtotals and total, plus the employee and time of the Preparing change. Keep a staff queue open. Follow the documented operator check through the interruption.

| Step | Evidence for the operator’s decision |
|---|---|
| 1. Determine whether orders are due. | Check the restaurant’s local schedule. At 10:00 AM ordering opens. At 9:00 PM new checkout closes as scheduled. While closed, guests can browse, an ordinary basket stays editable, and staff can finish accepted tickets when service is available. A scheduled refusal of new orders gives no evidence of an outage. |
| 2. Observe the interruption during posted hours. | The documented check identifies ordering as unavailable when that is established. A previously loaded staff queue retains its last successful check time and information with a stale warning. A first load reports failure. An inconclusive check leaves availability unconfirmed and tells the operator which check to repeat. A lost checkout response leaves that attempt uncertain until its recorded outcome is recovered. |
| 3. Restore service with the original durable data. | In current staff detail, match the original number, submission time, accepted lines and total, Preparing status and recorded staff history to the pre-interruption record. From the still-pending ordering browser, recover the original attempt. Compare its returned number and link with the pre-interruption record and find exactly one matching ticket in All. Separately reopen the retained link. It shows Preparing and tells the guest to wait. |
| 4. Finish the existing ticket. | Staff mark it Ready. A current read through the original link shows Ready and gives pickup and payment instructions. After handoff, staff mark it Collected. The same link shows Collected and no further pickup or payment prompt. Staff history adds each change once with the responsible employee and time. Guest tracking reveals no staff identity or internal history. |
| 5. Accept a fresh checkout. | During posted hours a guest deliberately submits a distinct valid order. Its confirmation has a new number. After the guest receives confirmation, staff start a fresh read of the All queue. It shows that number exactly once as Received. The original ticket is still Collected. |
| 6. Report the decision. | Confirm resumption only when steps 3–5 all succeed. Otherwise name each missing or failed observation, retain the verified observations, and leave resumption unconfirmed. For example, if the original link still shows only stale Preparing, staff progress may be confirmed while guest progress remains uncertain. If the post-confirmation read succeeds and omits the new order number, report the receipt and the missing kitchen ticket. If that read fails, kitchen receipt remains unknown. Report existing fulfillment and guest tracking as verified only when their own checks succeed. In either case, full shift resumption remains unconfirmed. |

**Missing storage exercise.** Exercise a missing data location and an empty one in separate, isolated runs. Before each interruption, create that run’s own test ticket on its original storage, mark it Preparing and record the evidence listed above. Leave the original data intact and start the established installation with the missing or empty location. In each run, ordering stays unavailable and staff see an unavailable queue. From the pending browser, check or safely retry the original attempt. Its outcome stays uncertain and the basket remains pending. Opening its retained link reports unavailable updates. Missing storage establishes neither rejection nor an invalid link. The operator can identify the missing restaurant data and the need to reattach the original storage. After reattaching that run’s original storage, follow steps 3–5 using its Preparing ticket. Reconcile and finish that ticket once, then verify a distinct new checkout before confirming resumption.

### Edge Cases

- A check outside posted hours can verify existing fulfillment, private tracking and recovery of an accepted checkout. Verification of a distinct new acceptance must wait for configured open hours. With no weekly opening, show closed and the labeled demo contact and omit a reopening time.
- A page left open across closing or a sold-out change uses the current hours and availability for a new checkout. An already accepted attempt still recovers its recorded ticket after either change.
- Guest access, a private tracking link and ordinary fulfillment access alone grant no availability-command authority. An unauthorized attempt leaves the dish and existing tickets intact.
- If staff report that a meal was handed over but the ticket is recorded as Cancelled, the operator reconciles the pickup number, the employee’s account of handoff and the recorded history with staff. The ticket stays Cancelled and its history is preserved. No second handoff or payment is due. [Staff handoff exception](../002-staff-fulfillment/spec.md#user-story-2--prepare-and-hand-over-the-accepted-meal-priority-p1)
- A working listener, cached guest status or previously loaded queue cannot confirm current ordering or fulfillment. During a failed check, the operator can identify the next observation needed without replaying an uncertain staff change.

## Requirements

### Functional Requirements

| ID | Requirement | Acceptance evidence |
|---|---|---|
| FR-01 | Document deliberate local initialization, safe local defaults, startup, where to open the menu, and how to obtain and use at least two distinct local employee sign-ins through generated local access or noninteractive provisioning. Keep credentials out of version control. | Story 1.1–1.3 |
| FR-02 | Initialize the supplied restaurant identity, pickup details, menu, availability and weekly hours. Create zero customer orders. Repeating setup preserves existing configuration, staff identities and credentials, availability, accepted orders, checkout outcomes, links and attributed history without duplicating accounts or menu entries. | Story 1.1–1.4 |
| FR-03 | Provide a documented operator-only command that identifies an existing dish, sets its availability to the requested value and reports the dish and resulting state. Repetition has the same effect as setting it once. Change only availability. | Story 2 and Edge Cases |
| FR-04 | Apply the setting on the next menu read and new checkout decision. Retain the guest’s reviewed basket on rejection, preserve recorded checkout outcomes and accepted tickets, and retain availability on restart with intact storage. | Story 2 |
| FR-05 | Document how to choose the listen address and port and the durable data location or connection without source edits. Local HTTP must support staff sign-in and use. Document the prerequisites and actual settings for network access, persistent storage and secure staff sessions over HTTPS on the hosted service. Identify steps requiring a hosting account. | Story 1 independent test and SC-05 |
| FR-06 | Provide a documented operator check that uses restaurant-local hours and reports scheduled closure, confirmed open-hours unavailability, verified ordering, or an inconclusive result. Show staff the difference between an initial failure, stale queue information and a confirmed empty queue. | Story 3.1–3.2 and Edge Cases |
| FR-07 | On restart or redeploy with the same intact storage, preserve restaurant data, recorded checkout outcomes, private links, accepted ticket contents and acknowledged staff changes. Require the original-ticket, guest-progress and distinct-checkout evidence before confirming resumption. Identify which checks failed or remain unverified. | Story 3.3–3.6 and SC-03 |
| FR-08 | If an established installation lacks its expected data, keep ordering unavailable and tell the operator there is a storage problem. Ordinary startup must never initialize a replacement restaurant. Reattaching the original data permits the operator to repeat the recovery check. | Missing storage exercise and SC-04 |
| FR-09 | Document the agreed hosted configuration of one Railway application service with one attached persistent volume holding restaurant data. Separate local observations from hosted verification, and record interruption type, environment and recovery timing. | SC-05 and SC-06 |

### Key Entities

- **Restaurant installation.** The supplied restaurant configuration, menu with current availability, provisioned employee identities and durable order records that belong to one restaurant.
- **Reviewed checkout attempt.** The guest’s original submitted selection and its recorded acceptance or rejection. A deliberately new checkout is a separate attempt.
- **Accepted ticket.** One order number connects the accepted meal, current status, internal employee-attributed history and the customer’s private, read-only progress link.

## Success Criteria

### Measurable Outcomes

| ID | Review outcome |
|---|---|
| SC-01 | Observe a reviewer follow the local instructions from a fresh checkout through menu access and two distinct staff sign-ins. Compare the menu and hours with the supplied configuration. Verify a healthy empty queue after restart before the first sale, then verify distinct employee attribution on a test order. Repeat setup on the populated installation in Story 1. Every recorded value and both sign-ins survive, with zero duplicate accounts, dishes or tickets. Record any step requiring assistance. |
| SC-02 | Compare the kitchen tickets in Story 2 before and after the availability changes. The earlier ticket remains fulfillable on its accepted terms. Changing availability and retrying the rejected attempt add zero tickets. Only the fresh accepted checkout adds one. Verify that the command confirms the requested dish and state on repeated use, that the setting survives restart, and that unauthorized access changes nothing. |
| SC-03 | Compare the pre-interruption record with the restored ticket field by field. Count one ticket for the original attempt, observe Preparing, Ready and Collected through its original link, and count one Received ticket for the distinct checkout. Exercise the split result in step 6. Give the reviewer evidence of the original handoff and the new guest receipt. Using an All queue read started after that receipt, check whether they distinguish a missing ticket from an unavailable queue and withhold confirmation of full resumption in both cases. |
| SC-04 | Exercise both missing and empty storage on an established installation. In each case observe zero reported acceptances, an unavailable staff queue and an identifiable storage problem. With the original data reattached, confirm recovery only after the complete shift check succeeds. |
| SC-05 | Locally, open the app at the chosen nondefault address and port, use a staff session over local HTTP, and recover the recorded order from the chosen nondefault durable location. On the agreed host, separately verify external access, staff sign-in and a protected action over HTTPS with secure session transport, and recovery with the attached storage after both restart and redeploy. Record each hosted claim as verified or unverified with its environment. |
| SC-06 | For a controlled routine restart, measure elapsed time from interruption until the existing ticket advances, its original link reflects the changes and the distinct new ticket appears once. **Five minutes is a proposed planning target.** Record the actual duration and whether the target was met. Time a redeploy separately over the same interval and label it as a redeploy. Incomplete checks leave resumption unconfirmed and elapsed time to verified resumption unknown. |

## Assumptions

- The operator has authority to run setup, availability and service checks. The two provisioned employees share fulfillment permissions. Menu editing screens, stock counts and additional staff roles are outside this feature.
- Shift exercises use isolated data and configured open hours. Recovery assumes the original durable data can be reattached intact. Recovery after permanent loss of the sole volume is outside the agreed deployment scope.
- The reviewed workflows supply the guest’s original checkout result, the kitchen’s accepted record and the guest’s current private status. These are separate observations of the same order. [Guest ordering](../001-guest-pickup-ordering/spec.md) · [Staff fulfillment](../002-staff-fulfillment/spec.md) · [Private tracking](../003-private-tracking/spec.md)
- Review uses SETUP, A1-AVAILABILITY and RUN, the supplied restaurant configuration, and the setup and service-recovery diagrams identified in design traceability. [Acceptance criteria](../../context/acceptance.md) · [Operating rules](../../context/product-specification.md) · [Restaurant and menu](../../context/restaurant-and-menu.md) · [Design traceability](../../design/traceability.md) · [S1 setup](../../design/diagrams/S1-setup.mmd) · [S2 service recovery](../../design/diagrams/S2-service-recovery.mmd)
