# Tasks for the guest order status refresh

## Phase 1. Baseline

- [ ] T001 Capture acceptance, pending checkout, and private tracking using the current integration branch and isolated fixtures. Note which fields, messages, and actions compete with the pickup number or immediate decision.

## Phase 2. Implementation

- [ ] T002 Refresh src/ordering/receipt.tsx with the shared guest styles. Prioritize confirmation, order number, and next action. Group tracking, copy feedback, and the manual-copy fallback. If using a shared Field for the fallback, verify that focus and selection land on the read-only link with its label available. Keep the accepted meal and total easy to verify and explain the link's private nature.
- [ ] T003 Refresh src/ordering/pending-basket.tsx. Keep the reviewed meal visible. Pair Check order and Retry safely with short explanations. Make the active operation and its settled or uncertain result visible, preserving the difference between reading the decision and resubmitting the saved attempt.
- [ ] T004 Refresh src/tracking/progress.tsx and src/tracking/tracking-page.tsx so status, last checked time, and next action read together. Put uncertainty ahead of last-known instructions. Give Collected and Cancelled clear final states and retain the cancellation reason and applicable guidance.

## Phase 3. Verification

- [ ] T005 Exercise the existing checkout recovery, confirmation, and tracking tests under tests/e2e/. Verify an accepted order, lost response and recovery, manual copy, current Ready, stale Ready, Collected, and Cancelled using a local fixture. Check that the same order and total survive recovery, actions give feedback while a request is running, and stale guidance cannot be mistaken for an instruction to collect now. Check focus and status announcements across automatic updates.
- [ ] T006 Run lint and type checks. Capture phone and desktop before-and-after examples of confirmed, uncertain, and ready states. Walk the recovery and copy controls with a keyboard and record the checks actually performed.
