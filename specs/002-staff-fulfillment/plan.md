# Implementation plan — Staff fulfillment

**Branch** `plan/staff-fulfillment` · **December 3, 2026** · **Reviewed for task generation**

[Reviewed staff specification](spec.md) · [Mesa Tica constitution v1.0.1](../../.specify/memory/constitution.md)

## An ordinary shift

1. **Find the next meal (B1).** Luis signs in with his provisioned account. Active opens with Received, Preparing and Ready tickets in order of acceptance, earliest first. Ties use the pickup number. Each row shows number, restaurant-local submission time, status and an accepted meal summary. Luis opens the oldest Received ticket needing preparation. Reading it leaves its history untouched.
2. **Prepare it (B2–B3).** Luis sees the pickup number beside the accepted quantities, names, unit prices, subtotals and total. He chooses **Mark Preparing** when he starts, then **Mark Ready** when the meal is ready. On each acceptance his coworker sees the change, Luis's identity and time. The guest's existing private link moves from waiting to instructions to collect at the Mesa Tica pickup counter.
3. **Match the guest at the counter (B-PICKUP).** In a shift with 20 active tickets, two Ready meals both contain chicken casado and iced tea. In this example, number 1042 has two casados and one tea (₡10,000), and 1043 has one casado and two teas (₡6,500). The guest shows 1042. Luis selects Ready, finds 1042 and checks the quantities against the actual meal. Before handoff, Luis needs a current Ready detail, the matching number and matching quantities. If the detail is marked stale, he keeps the meal at the counter and checks again. If the number or contents differ, he can return to Ready and keep looking. Opening either ticket records nothing.
4. **Record the completed handoff.** Luis hands over the matched meal, then chooses **Mark Collected** on 1042. On acceptance, the guest sees Collected with the original summary. Back takes Luis to Ready at his previous place in the queue. Number 1042 has left Ready and Active and remains under Collected and All. Number 1043 is still Ready with its original history. The application records fulfillment only. Payment takes place outside it.

## The queue while people work

Offer Active, Received, Preparing, Ready, Collected, Cancelled and All. Keep the filter in the queue URL and the return location in navigation state. Remember the focused ticket and its scroll position. Reconcile each current response by stable ticket ID, preserving the selected filter, existing DOM controls, position, focus and active text selection. When the focused ticket leaves, use the next surviving row at that place, then the previous row or filter if needed. Announce the removal briefly. On return, read the selected queue again before treating it as current. [Staff experience](../../context/experience.md) · [Queue sequence](../../design/diagrams/B1-queue.mmd)

| What Luis sees | His next action |
| --- | --- |
| First read in progress | Wait for the queue or detail to load. Show a loading message. |
| Successful current read | Work from the rows or ticket. With zero matches show “No active orders” or “No orders match the Ready filter,” as appropriate. Stay on the filter for incoming work or select another. Display the last successful check, even on an unchanged or empty result. |
| First read failed | Explain the connection or service problem and offer **Try again**. There is no check time, empty result or inferred status. |
| A later read failed | Keep the prior snapshot and time, mark them stale and offer **Check again**. A stale detail withholds changes. Connectivity returning triggers a read. Only a successful current read clears the warning. |
| Ticket unavailable on an authorized current read | Explain that the ticket cannot be opened. Offer the selected queue. |
| Access expired or denied | Clear protected information immediately upon detection, stop updates and hide the draft. Expiry offers sign-in. Denial explains that an authorized account is required. |

Use one current-view GET on entry and poll while visible, aiming for a check every two seconds with at most one scheduled read in flight. Check immediately on return to the tab, reconnection, explicit retry or filter change. Use a bounded request deadline so a failed read can be retried. Tie every result to the sign-in session generation, target (including filter), and request sequence. Invalidate outstanding reads on navigation, write submission/outcome and access loss. Ignore superseded results in full, including warnings, announcements and check times. Reject detail older than the highest known revision. A current-session denial locks the view even if it races an older data read. Repeated reads never trigger a write. [Refresh and access contract](contracts/fulfillment.md)

## Choosing a change and recovering the result

The [lifecycle table](data-model.md#allowed-transitions) is the server's authority and supplies the UI's permitted actions. Capture Luis’s current sign-in along with the ticket, source status, revision and target when he **chooses** the action. If a coworker signs in on another tab of the same browser before submission, the original choice cannot be recorded under the coworker’s name. Current detail can keep refreshing. A cancellation dialog retains that original choice when the revision on screen advances. Name the ticket, explain that the guest will see the reason, and ask for the fulfillment problem without soliciting personal details. Keep the reason on dismissal, focus the invoking control and write nothing. Only final confirmation sends the reason.

If Elena marks the Preparing meal Ready while Luis is typing, his original confirmation reaches the server as a Preparing decision. SQLite accepts at most one change from that revision and commits status, next revision and an attributed event together. The loser receives the ticket number, attempted change, current state and history. Explain e.g. “1042 changed to Ready while you were cancelling it. Review the ticket before choosing another action.” Even if Ready permits cancellation, another attempt requires Luis to choose it anew and confirm. [Staff transition sequence](../../design/diagrams/B3-transition.mmd)

**If the response disappears after handoff, the guest already has the meal.** Tell Luis “The meal was handed over. Check whether collection was recorded.” Withhold further changes pending review. **Check ticket and history** performs a fresh authorized read. While it fails, Luis can wait, check again, or bring the number and physical handoff to the shift operator. No recovery step calls for a second handoff or payment.

| Current evidence on the same ticket | What Luis can conclude and do |
| --- | --- |
| The next history event from his chosen revision records Collected | Read back the employee and local time. It may be Luis or Elena. Collection is recorded once. Return to the same queue filter. |
| The ticket is still Ready with no later event | As of that read collection has yet to appear. A delayed request could still arrive. Luis can check again or, after reviewing the current ticket, deliberately choose to record the handoff already completed. A competing or late write from that revision can only conflict. |
| Elena's cancellation won from Ready | Show Cancelled, Elena, time and accepted reason. A late Mark Collected conflicts without an entry. Luis brings the number and the fact of handoff to the shift operator, who reconciles the physical handoff with this history. The ticket stays Cancelled. The guest's link shows the recorded cancellation and reason. |
| The response to Mark Ready was lost earlier in the shift | Read the event immediately after the chosen revision, even if the ticket has advanced again. “Marked Ready by Luis” and “Marked Ready by Elena” resolve different outcomes despite the same Ready status. Failed or incomplete reads leave the result uncertain. |

## Technical context and ownership

One Next.js App Router application on Node 24 serves same-origin React pages and route handlers locally and on one Railway service. Use TypeScript, ordinary CSS and the shared SQLite file through `node:sqlite`. Keep transactions short and synchronous. Configure the local path or the file on the attached persistent volume via the same `MESA_DB_PATH` setting. Build staff sign-in, queue, detail and cancellation views with the components and theme in the [shared frontend and tooling plan](../001-guest-pickup-ordering/plan.md#shared-frontend-and-development-tooling). Use tablet and desktop browsers, English labels, whole CRC amounts and America/Costa_Rica dates and times. [Guest plan](../001-guest-pickup-ordering/plan.md) · [Design decisions](research.md)

| Boundary | Responsibility and proposed source location |
| --- | --- |
| Restaurant operations | Ordering delivers the shared initialization command, configured database and distinguishable accounts with equal fulfillment rights under the Operations contract. Operations verifies these through the full first-shift walkthrough. Ordinary startup verifies expected storage. Missing or inconsistent storage reports unavailable. [Operations spec](../004-restaurant-operations/spec.md) |
| Guest checkout | Commit one Received ticket, acceptance time, accepted lines/total, pickup number and checkout event. Fulfillment consumes that row. Number, meal and prices survive service close, menu changes and restart. [Ordering contract](../001-guest-pickup-ordering/contracts/ordering.md) · [Guest data model](../001-guest-pickup-ordering/data-model.md) |
| Fulfillment | Staff shell and same-origin routes in `src/app/staff/` and `src/app/api/staff/`. Session resolution, queue UI, polling, action selection and draft handling in `src/staff/`. Ticket revision, lifecycle transaction, history and projections extend `src/orders/` and `src/db/`. |
| Private tracking | Its existing token reads a consistent guest projection from that ticket. Received/Preparing mean wait, Ready supplies pickup guidance, Collected confirms handoff, and Cancelled supplies the accepted reason and labeled contact. Employee identities, history and draft text stay private. [Private tracking spec](../003-private-tracking/spec.md) |
| Verification | Real file-backed transaction and route tests plus separate browser profiles in `tests/`. Hosted and employee exercises have their own evidence conditions. [Quickstart](quickstart.md) |

## Constitution check

| Principle | Before design | After design |
| --- | --- | --- |
| I. Honor accepted work | The kitchen must cook and hand over the purchased meal. | Fixed accepted lines and number, guarded transitions and a single durable commit preserve the agreement and the winner's history. |
| II. Recover from the recorded outcome | A lost reply at the counter leaves a real meal in the guest's hands. | A read of detail and attributed history resolves who changed the ticket. A stale, conflicting or uncertain action cannot replay. The operator handles a recorded cancellation after handoff. |
| III. Limit access to the task | Staff need the kitchen queue. The guest needs one order. | A revocable opaque cookie authorizes every staff read and change. Separate field lists, protected-view clearing and ticket-scoped draft restoration enforce each boundary. |
| IV. Make the next action understandable | A keyboard or screen-reader user must be able to decide which meal to hand over and when to wait. | Number and quantities appear together. Worded outcomes, stable focus, a named confirmation dialog and a read-only recovery action support the observed exercises. |

Both planning gates pass at design review. Database behavior, production timings and unaided completion remain to be observed.

## Review coverage

| Work to review | Feature requirements and outcomes | Acceptance checks |
| --- | --- | --- |
| B1 access, freshness and position | FR-01, FR-02, FR-03, FR-04, FR-11, FR-12 · SC-04, SC-05, SC-06 | B1, B1-STALE, ACCESS, REQUEST, EXPERIENCE, Q-QUEUE |
| B2 accepted meal and counter handoff | FR-03, FR-05, FR-06, FR-08, FR-10, FR-12 · SC-01, SC-02, SC-05 | B2, A1-AVAILABILITY, B-PICKUP, RUN |
| B3 lifecycle, cancellation, conflict and recovery | FR-01, FR-06, FR-07, FR-08, FR-09, FR-10, FR-11, FR-12 · SC-02, SC-03, SC-04, SC-05 | B3, B3-CONFLICT, B3-RECOVERY, Q-CONSISTENCY, ACCESS, REQUEST, EXPERIENCE |

The [validation guide](quickstart.md) gives the exercises and evidence to collect. The [acceptance checks](../../context/acceptance.md) and [story-to-diagram index](../../design/traceability.md) provide the shared review baseline.
