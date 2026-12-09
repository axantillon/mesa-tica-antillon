# Tasks for the staff workspace refresh

## Phase 1. Baseline

- [ ] T001 Capture the local staff sign-in, queue, and ticket with two similar test orders. Assess how staff find the current filter, distinguish the orders, and return from a ticket.

## Phase 2. Implementation

- [ ] T002 Apply the shared interface controls to staff sign-in and workspace navigation in src/app/staff/ and src/staff/access.tsx. Give staff a clear path to the queue and keep identity, sign-out, loading, and access-expired states understandable. Reuse the shared Field pattern for labeled sign-in inputs and test submission and errors.
- [ ] T003 Refresh src/staff/queue.tsx and src/staff/staff.css. Make the selected filter, pickup numbers, current statuses, and distinguishing meal quantities easy to scan. Evaluate UI SDK Select where it offers a clearer or more usable filter. Maintain focus and scroll when returning to the queue and communicate when a row leaves the selected filter.
- [ ] T004 Refresh src/staff/ticket-detail.tsx and src/staff/cancel-dialog.tsx. Prioritize the order number, status, meal, and next permitted action. Keep cancellation distinct and show which reason the guest will see. Evaluate UI SDK Alert Dialog against the existing dialog's focus, Escape, draft, and stale-ticket behavior. Record the choice and why. Keep history within reach. Present stale and uncertain outcomes with the safest next action.

## Phase 3. Verification

- [ ] T005 Exercise the staff queue, handoff, cancellation, and recovery tests under tests/e2e/. Match one of two similar meals, record collection after handoff, and return to the prior filter. Verify keyboard focus restoration, cancellation confirmation or dismissal, sign-in field names and errors, and a stale or uncertain ticket.
- [ ] T006 Run lint and type checks. Compare staff screenshots and walk one end-to-end guest order through checkout, Ready, and Collected on the integrated branch. Record visual evidence, verified behavior, and checks that still require a person or assistive technology.
