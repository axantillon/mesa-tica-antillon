# Feature Specification: Staff fulfillment

**Feature branch** `002-staff-fulfillment` · **Created** 2026-12-03 · **Status** Reviewed for planning

**Scope** An authorized employee follows an accepted pickup ticket from the kitchen queue to handoff. Coworkers share its progress. The guest sees the outcome through the order’s existing private link. Restaurant operations provisions accounts.

The B1–B3 stories and product rules define scope. Acceptance IDs below refer to the pickup-shift checks. [User stories](../../context/user-stories.md) · [Product specification](../../context/product-specification.md) · [Acceptance checks](../../context/acceptance.md) · [Staff experience](../../context/experience.md)

## User Scenarios & Testing

### User Story 1 — Find the next ticket needing attention (Priority P1)

Luis signs in at the start of a shift. He needs to know which meal has waited longest and whether he is looking at the current queue. This is the starting point for coordinating work, even before he changes a ticket.

**Independent test.** Use a provisioned account and tickets in all five statuses, including two submitted at the same time. Exercise B1, B1-STALE and ACCESS with a second employee changing a ticket.

1. **Given** valid credentials, **when** Luis signs in, **then** Active opens with Received, Preparing and Ready tickets, oldest submission first. Tied submissions have a stable order by pickup number. Each row identifies the number, restaurant-local submission time, status and a meal summary.
2. **Given** the Ready filter, **when** a coworker marks one ticket Ready and collects another after handoff, **then** the first appears and the second leaves automatically. Opening a ticket and returning preserves Ready. Collected and All still contain the collected ticket.
3. **Given** a successful read with zero matches, **when** Luis checks the queue, **then** Active says “No active orders” and any other filter names or identifies the empty selection. The last successful refresh time is visible even when no order changed. A first load in progress shows loading. A failed first load explains how to retry and shows neither an empty result nor a check time.
4. **Given** a previously loaded queue, **when** refresh fails, **then** the earlier tickets and successful check time remain with a stale warning. Reconnecting leaves that warning in place until a current read succeeds. A delayed older result cannot bring a collected ticket back, change the selected filter or advance the check time.
5. **Given** rejected credentials, **when** sign-in fails, **then** the employee gets generic guidance to check credentials without learning whether the account exists. A timeout gives connection/retry guidance. A temporarily limited attempt gives generic retry guidance. None reveals order data.
6. **Given** an open staff view, **when** access expires or is denied, **then** protected data disappears, protected updates stop and the employee sees sign-in or access-denied guidance. Confirmed sign-out ends access, including on return to a previously opened ticket. An unconfirmed sign-out prompts a retry.

### User Story 2 — Prepare and hand over the accepted meal (Priority P1)

The kitchen needs the meal and price the guest agreed to. At the counter, similar meals can belong to different guests. The pickup number identifies which Ready ticket to inspect before handing over the food.

**Independent test.** For B2 and A1-AVAILABILITY, change a menu entry after an order is accepted and inspect the ticket. For B-PICKUP, give the employee a guest’s number and the reference queue of 20 active tickets, including two similar Ready meals with distinct numbers.

1. **Given** a guest’s confirmation and the staff ticket with the same pickup number, **when** the menu changes after checkout, **then** compare the two records. Staff see the quantities, names, unit prices, subtotals and total the guest accepted. The number and submission time stay attached to that meal through collection.
2. **Given** the two similar Ready meals, **when** the guest gives their number, **then** the employee can use the queue and its filters unaided to find the exact Ready ticket, see its number beside the accepted items and verify quantities against the meal. If the number or meal does not match, or the ticket is no longer Ready, the employee can leave without recording collection. Inspecting either ticket leaves its status and history untouched.
3. **Given** a verified match, **when** the employee hands over the meal and the restaurant accepts Mark Collected, **then** only that ticket becomes Collected. It leaves Ready and Active, the selected filter is preserved on return, and its private link shows Collected. The other ticket remains Ready with unchanged history. If the response to Mark Collected is lost after handoff, the employee knows the guest has the meal. Only the recording of collection is uncertain. Check the current ticket and history before another action (Story 3.5). Recovery must never instruct staff to hand over the meal or collect payment again. Payment takes place outside the application.
4. **Given** a retained ticket in any status, **when** an authorized employee opens it, **then** they can inspect its accepted contents, current status, permitted actions and dated, employee-attributed changes. A cancelled ticket includes the cancellation reason. An unavailable ticket offers a return to the queue.

5. **Given** Luis has handed over a Ready meal, **when** a coworker’s cancellation is accepted before Luis records collection, **then** Luis sees the recorded Cancelled status and its attributed history. If he submits Mark Collected against the earlier Ready state, it returns a conflict and adds no history entry. Luis brings the pickup number and the fact of handoff to the shift operator. Staff do not hand over another meal or take payment again. The guest’s private link shows the recorded cancellation and its confirmed reason.

### User Story 3 — Tell coworkers and the guest what happened (Priority P1)

An employee starts preparation, marks the meal Ready or explains why the restaurant cannot fulfill it. Coworkers need to see whose action took effect, especially when two people work on the same ticket.

**Independent test.** Give two authorized employees a Preparing ticket and the guest its private link. Exercise B3, B3-CONFLICT and B3-RECOVERY. Repeat the lifecycle checks from each starting status.

1. **Given** a Received ticket, **when** staff start preparation, mark the prepared meal Ready, then record handoff, **then** coworkers see Preparing, Ready and Collected in sequence. Each accepted change records its employee and time. The guest sees the corresponding progress and pickup guidance.
2. **Given** an active ticket, **when** an employee chooses Cancel order, **then** confirmation identifies the ticket and explains who will see the reason. A blank or whitespace-only reason receives a correction. Before acceptance, the guest’s link continues to show the recorded status and reveals no draft reason. Dismissing leaves the ticket and history untouched and keeps the typed reason in the open view. Confirming a valid reason against the current ticket records Cancelled once and shows the exact reason to the guest.
3. **Given** two employees chose individually valid changes from the same ticket state, **when** both submit, **then** exactly one succeeds. The other sees an explained conflict identifying the ticket, the change and the current state. Only the accepted change adds a history entry, attributed to the employee who made it. Any further change requires reviewing the result and choosing a currently permitted action anew.
4. **Given** Luis opens cancellation on Preparing and enters a reason, **when** a coworker marks Ready and Luis’s detail refreshes before he confirms, **then** his original confirmation conflicts. The ticket stays Ready with only the coworker’s new entry. Luis can review the Ready ticket and deliberately choose and confirm cancellation again. The background refresh cannot make his earlier choice apply to Ready.
5. **Given** the response to Mark Ready is lost, **when** current detail or history cannot be read, **then** the result stays uncertain and the employee can check again without resending the change. A Ready status alone cannot identify who marked the meal Ready. Compare two outcomes with that same status: the history attributes the accepted change to this employee, or it attributes the change to their coworker. Staff can tell whose action took effect. Each read leaves history untouched, and another change requires a fresh choice against the current ticket.
6. **Given** an entered cancellation reason, **when** detail refresh fails or same-tab access expires, **then** the draft survives while browser storage is available. While access is lost the view withholds protected details and draft text, even if a refresh started before expiry arrives late. After successful sign-in, reload the ticket and history before showing the draft or allowing another change. The draft belongs only to its original ticket and restoring it never submits a cancellation.

### Edge Cases

- A stale ticket requires a current read before a change. A late detail response cannot restore an obsolete action, replace a newer history or change the successful check time. A first failed read offers recovery without inventing a status.
- Closing time can pass while an order is Received, Preparing or Ready. Staff can still finish it. Age and closing time never expire, delete or automatically cancel an accepted ticket.
- After a restart with intact restaurant data, the employee can reconcile the same number, accepted terms and acknowledged history and continue from its current state. Missing expected data must surface as unavailable service rather than a healthy empty shift.

## Requirements

### Functional Requirements

| ID | Required behavior |
| --- | --- |
| FR-01 | Check employee authorization for every queue read, detail/history read and change, including attempts made directly outside the visible controls. A pickup number grants no online access. A private tracking link grants only the associated guest view. Signed-out, expired and unauthorized attempts disclose no protected details and cannot alter a ticket. |
| FR-02 | Offer provisioned staff sign-in and sign-out with the access and failure outcomes in Story 1. After access loss, require successful authorization to read the ticket again. Show protected details and enable permitted changes only after current information is available. |
| FR-03 | Offer Active by default, each individual status, and All. Apply the chosen filter and stable oldest-first order on initial load, automatic updates and return from detail. Every newly accepted matching ticket appears once. |
| FR-04 | Automatically refresh open queue and detail views. Distinguish loading, current information, a confirmed empty queue, initial failure, stale information and access loss. Display the last successful check in restaurant-local time. Preserve prior information/time on service failure and clear the warning only on successful current information. Ignore superseded results. |
| FR-05 | Preserve the accepted ticket identity, local submission time, meal and full CRC price breakdown for staff in every status. Include dates when needed to distinguish days. Keep the number and accepted items visible together for verification at handoff. |
| FR-06 | Offer and accept only the actions in the lifecycle table. Mark Collected records a completed handoff on the verified Ready ticket. Skipped, reversed, repeated and terminal changes add no history. Staff can finish accepted orders after close. |
| FR-07 | For Cancel order require an explicit final confirmation naming the ticket and a nonblank customer-visible reason describing the fulfillment problem. Avoid soliciting personal details. Dismissal, failed refresh and same-tab reauthentication preserve the draft as described in Story 3. |
| FR-08 | Record each accepted change and its employee/time history together. Keep the accepted record and history across restart with intact data. Coworkers see current progress and internal history. Guests see only their order’s customer-facing details, including current progress and the exact confirmed cancellation reason. |
| FR-09 | Compare every change with the ticket as seen when the employee chose the action, including actions pending confirmation during a refresh. Exactly one competing valid change from that state succeeds. Explain the conflict, show current detail and require a fresh choice even if the original action is still permitted. |
| FR-10 | Distinguish confirmed acceptance, rejection, conflict and unknown outcome. While a submitted change is uncertain, allow read-only checks of current ticket and history. Withhold a further change until the employee can review the result. Never replay a change automatically. |
| FR-11 | Reject malformed requests, unsupported formats and unknown queue filters explicitly. Where JSON is accepted, malformed JSON returns HTTP 400. A JSON-only operation returns HTTP 415 for an unsupported media type. An authorized unknown-filter request returns HTTP 400. Other supported formats give an explicit correction for malformed input. Each rejection leaves orders/history intact, discloses no protected data, and permits a subsequent valid request. |
| FR-12 | On staff tablets and desktops, support keyboard and screen-reader completion from sign-in through handoff, cancellation, conflict and recovery. Identify the ticket and action in control labels or accessible context. Announce status, outcomes and actionable errors in words. Maintain visible focus and active input across automatic updates. Move focus into cancellation confirmation and return it predictably on dismissal. Support readable contrast, usable targets, text scaling and reflow, reduced motion and, if used, reduced transparency. |

**Ticket lifecycle**

| Current status | Permitted next actions |
| --- | --- |
| Received | Mark Preparing or Cancel order |
| Preparing | Mark Ready or Cancel order |
| Ready | Mark Collected after handoff or Cancel order |
| Collected | None |
| Cancelled | None |

### Key Entities

- **Pickup ticket.** One accepted guest order with a unique pickup number, restaurant-local submission time, accepted meal, total and current status. Each accepted line carries the dish name, quantity, unit price and subtotal.
- **Employee and status history.** Each authorized employee has a distinguishable identity. Each accepted staff action belongs to one ticket and records the change, employee and time. The history is staff-only.
- **Cancellation reason.** An employee’s draft belongs to one ticket. Only the reason for a confirmed, accepted cancellation becomes visible to the guest.

## Success Criteria

### Measurable Outcomes

| ID | How to judge the outcome |
| --- | --- |
| SC-01 | In the counter exercise, observe whether the employee finds the numbered Ready ticket, verifies the meal and records collection after handoff without help. Record assistance or wrong selections even if the correct ticket is eventually collected. Inspect both histories: the matched ticket has one new Collected entry and the similar ticket is unchanged. On return, the selected filter is preserved and the guest’s link shows Collected. Exercise the same outcome with keyboard and screen-reader access. |
| SC-02 | From each of the five statuses, exercise the lifecycle with authorized staff acting on the current ticket. Each permitted change with its prerequisites met adds exactly one attributed entry. Each disallowed change leaves status and history unchanged. Compare staff and guest views after each acceptance, including cancellation. Guest views and public errors disclose zero employee identities or internal history entries. |
| SC-03 | For two individually valid changes competing from the same ticket revision, verify one accepted change, one explained conflict and no automatic retry. The proposed exercise samples 100 pairs; the guarantee applies to every pair meeting those conditions. For the lost-response cases in Story 3.5, verify staff can identify the recorded employee and that repeated checks add zero entries. |
| SC-04 | For each access and request rejection in FR-01, FR-02 and FR-11, verify zero disclosures of protected data, zero order/history changes and a successful subsequent valid staff operation. Exercise direct reads and changes, including with guest-only access. For an authorized employee, compare an unknown filter with a valid filter having zero matches. Only the valid selection can report a current, empty queue. |
| SC-05 | In observed staff exercises, keyboard and screen-reader users can each identify the ticket, distinguish empty, stale, expired-access, conflict and uncertain outcomes, and carry out the next permitted action unaided. Where waiting is appropriate, ask what they are waiting to learn. Check cancellation focus/return, announced corrections, retained input and focus during a refresh, zoom/reflow, contrast, target usability and applicable motion/transparency preferences. Record any missed outcome or assistance. |
| SC-06 | **Proposed queue targets.** Under the reference workload below on connections of at least 10 Mbps, 95% of queue loads finish within 2 seconds and 95% of matching new orders or status changes appear within 5 seconds of acceptance. Record the environment and measured times separately. During that exercise, verify each newly accepted order appears once in the matching queue. A duplicate row fails FR-03 regardless of timing or workload. |

## Assumptions

- **Reference workload assumption.** One 15-minute lunch rush starts with 20 active tickets, 20 customers browsing or checking out, 20 open tracking pages and three staff sessions. Thirty distinct valid orders arrive over the interval, averaging two per minute. These are proposed measurement conditions. Timing and unaided completion need observation.
- **Operational dependencies.** Restaurant operations supplies distinguishable employee accounts with equal fulfillment permissions. Guest ordering supplies the accepted ticket. The existing private link shows the guest’s corresponding status, Ready pickup guidance, Collected handoff outcome, or Cancelled reason and contact. Account administration, menu editing, guest tracking design and payment processing are outside this feature.
- **Review references.** Follow the traceability index from each story to its design view. [Traceability](../../design/traceability.md) · [Lifecycle](../../design/diagrams/03-order-lifecycle.mmd) · [Staff queue](../../design/diagrams/B1-queue.mmd) · [Accepted detail](../../design/diagrams/B2-detail.mmd) · [Staff transition](../../design/diagrams/B3-transition.mmd)
