# Guest pickup ordering review evidence

## Local build

Review date 2026-12-04 (America/Costa_Rica). Build under review is the revision containing this
record, based on reviewed baseline `63bf344`. Local environment was macOS arm64, Node 24.18.0,
npm 11.16.0, Next.js 16.5.0 and the Playwright Chromium headless browser. Browser cases use a
production build, isolated copied SQLite installations and one loopback origin per shift.
The test-only server clock uses December 4 in Costa Rica, with explicit cases at 10:00 AM,
noon, 8:59 PM and 9:00 PM. The closing test sets the guest browser to Asia/Tokyo.

A fresh source copy passed `npm ci`, `npm run lint`, `npm run typecheck`, `npm test` and
`npm run build`. The production loopback suite, `npm run test:e2e`, passed 29 cases and
skipped three live handoff cases. The Node suite passed 21 unit, route-contract and
file-backed integration cases. Development and production entry points returned the menu
on loopback with explicit hostname and port overrides. A production listener started with
the expected file missing, reported the storage problem, and served the unavailable menu
and a 503 data response while the target file stayed absent.

| Coverage | Observed |
| --- | --- |
| Installation (T001–T005) | Explicit setup produced nine dishes, a seven-day schedule, two enabled employees and zero orders. Both generated passwords verified against distinct salted records. Repeat setup left the file unchanged. A second local database used the same owner-only sign-in file. Missing, empty, incompatible and interrupted initialization cases refused to bootstrap during ordinary reads. Empty menu and schedule remained valid. |
| Menu and basket (T006–T010) | Fish casado stayed listed at ₡5,000 and Add was disabled. The basket reached ₡7,900, ₡8,900 and ₡6,500 at the specified edits. Invalid inputs retained the last valid quantity and blocked review. Removing the final row focused the link back to the menu. The closed cart remained editable and showed the next local opening or the labeled demo contact. |
| Review and checkout (T011–T020) | The reviewed two Chicken casados and one Iced tea at ₡10,000 produced zero records on review. The receipt's pickup number identified one Received order with the same accepted names, quantities, unit prices, subtotals and total, one revision-zero event and one accepted decision. Repricing in both directions and at an unchanged total, removal/sold-out/rename, and closing produced corrections. Rejected attempts had no ticket, accepted lines or opening event. Invalid request representations disclosed no saved result and preserved the recorded state. |
| Recovery (T021–T027) | Both actions recovered the original acceptance or rejection after close, menu changes and listener restart. An unrecorded Check wrote zero rows. Duplicate requests across a checkout lock, restock/sellout ordering, rollback, a lock deadline and withheld commit evidence preserved whole decisions and opened no replacement database. Both a short first visit and an already controlled visit reopened the frozen lunch basket offline. Reconnect recovered by read with no new POST. Only three public versioned assets were in the ordering cache. |
| Receipt return (T028–T031) | Controlled private responses exercised Received, Preparing, Ready, Collected and Cancelled. The meal and ₡10,000 order total survived unavailable and invalid-link responses. A saved Ready status cleared on definitive invalidation. Offline return retained the last successful check and labeled instructions last known. A superseded response did not replace the current result. Copy success, focused manual copy, failed pre-send saving and recovery after failed receipt saving were observed. |
| Automated accessibility | Axe returned zero violations on the sampled menu, cart with a quantity error, review, pending basket and immediate receipt. Chromium also checked visible keyboard focus, final-line removal, 44 px targets, reduced-motion preference and reflow at a 320 px viewport with 200% root text sizing. Human keyboard and screen-reader observations are open. |

## Q-SUBMISSION sample (T037)

The 100-attempt sample used the actual checkout writer and outcome reader over four concurrent
Node processes sharing the shift file. A lost response was modeled by withholding the initial
result from the caller and looking it up by the original attempt identity. Browser tests exercise
actual response suppression independently.

| Cases | Exercise | Tickets per attempt | Observed total |
| ---: | --- | --- | ---: |
| 25 | First valid submission | 25 with exactly one | 25 |
| 25 | Repeated accepted submission | 25 with exactly one | 25 |
| 25 | Response withheld, then read | 25 with exactly one | 25 |
| 25 | Definitive rejection, then valid replacement body with the same identity | 25 with zero | 0 |

Independent SQLite inspection counted 100 decisions, 75 distinct tracking identities,
75 opening events and 150 accepted lines. Each accepted decision linked to one ticket and
each rejection linked to zero. Duplicate tickets and accepted rejections both counted zero.

## Staff handoff (T033)

Passed during the December 4 local staff shift. The combined Staff T026 and Ordering T033
observation records the receipt, fresh All queue, accepted meal, post-close fulfillment,
and the repeat comparison after a menu change. The stand-alone Ordering contract exercise
also passed. [Shared kitchen comparison](../002-staff-fulfillment/review-evidence.md#real-checkout-and-kitchen-handoff)

## Private Tracking handoff (T034)

Passed during the December 4 local Tracking pass. The production browser suite opened the copied
checkout-issued link and the distinct link from a deliberate repeat in a separate profile. Each
matched its own accepted meal and the pickup number alone disclosed no order. The same-tab saved
confirmation issued a network-only check through the active Ordering worker and showed the recorded
progress. The actual routes covered all five guest statuses, a lost accepted reply recovered as
Ready after close, stale Ready during a failed return, and a successful refresh to Collected.
Independent SQLite inspection confirmed that the receipt and tracking GETs preserved both tickets
and histories. [Shared local evidence and physical-device status](../003-private-tracking/review-evidence.md#browser-integration)

## Handoff checks still open

| Task | Dependency | Verification asset |
| --- | --- | --- |
| T035 | Unaided keyboard and screen-reader observers, on phone and desktop | [Quickstart §4](quickstart.md#4-observe-accessible-decisions-sc-03) and the observation rows below. |
| T036 | Operations-provisioned Railway installation with Tracking | [Quickstart §5](quickstart.md#5-record-hosted-evidence-and-proposed-targets) and the hosted observation rows below. |
| T038 | Integrated Railway service and workload | Q-MENU measurement rows below. |
| T039 | Ten first-time participants | Q-USABILITY-ORDER measurement rows below. |

The handoff tests use the installed employee sign-ins privately. Hosted deployment and participant
observations remain open.

### Participant and accessibility observations (T035, T039)

Use a separate observation per device, participant and assistive technology. Capture the
participant's stated conclusion and next action before helping. For T039 use ten first-time
participants ordering three items. Count those who finish unaided within three minutes, with
a proposed target of at least nine out of ten.

| Scope | Fields for each observation |
| --- | --- |
| Checkout and correction | Participant ID, build, device, browser, assistive technology, local date/time, total/payment/acceptance answer, incorrect-quantity identification, single and final removal and menu return, repriced amount and next action. |
| Pending and receipt | Participant ID, which action they expect Check or Retry to perform, conclusion and next action for accepted/rejected/unknown, understanding of frozen edits and waiting, manual copy and last-known Ready decision. |
| Interaction and completion | Keyboard path, focus at changes, announcements, enlarged text and reflow, contrast, target size, reduced motion, focus on background updates, completion, elapsed time, errors, assistance and abandonment. |

### Railway observations (T036, T038)

For T036 capture build, runtime, public HTTPS origin, one instance, listener and port, volume
identity/mount and canonical SQLite path. Observe public menu and order acceptance, then use a
fresh profile for the original link. Verify the two fixed request paths, network-only private
reads and absence of bearer values in application and Railway HTTP logs. Record the observation
as a result and omit private values from shared notes.

| Event | Fields |
| --- | --- |
| Railway Restart | Observed interruption and return times, accepted and rejected attempt recovery, original number, meal and link equality, distinct fresh order during service, and ticket counts. |
| Railway Redeploy | Same fields, recorded independently of Restart. |
| Q-MENU | Build and host, 15-minute interval, connection speed (at least 10 Mbps), initial 20 active tickets, 20 guests browsing or checking out, 20 open tracking pages, three staff sessions, and 30 distinct valid orders and queue counts. |
| Each menu navigation | Start time, time until current prices, availability and controls are usable, duration, failure or unfinished outcome, and any lock and memory observation. Report on-time loads divided by all attempted loads, including failures and unfinished loads, against the proposed 95% within two seconds. |

## Operations pass handoff

The [Operations verification record](../004-restaurant-operations/review-evidence.md)
adds real setter commit-order cases, post-restock retry of a recorded rejection, and two
separate no-create storage-loss drills. In each storage drill the same saved attempt remained
pending through failed Check and safe Retry, recovered its original receipt and link after
reattachment, and a distinct confirmed checkout subsequently appeared once in a current All.
The Railway and participant requirements in the worksheets above remain open.
