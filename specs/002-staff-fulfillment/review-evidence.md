# Staff fulfillment review evidence

## Local run on December 4, 2026

The staff implementation extends the shared Ordering installation at `730813c`. This run used
Node 24.18.0 on macOS arm64, an optimized Next.js build on loopback HTTP, and Chromium.
Each case copied an explicitly initialized SQLite installation to a separate writable file.
The provisioned Luis and Elena accounts used independent staff contexts. Browser cases that
placed meals used a separate guest context. The fixture controlled the server clock with
Costa Rica service hours. Response interception and transaction fault injection lived in the
test harness.

The prerequisite check resolved `SPECIFY_FEATURE_DIRECTORY=specs/002-staff-fulfillment` to this
feature. The requirements checklist passed all 16 checks. The installed file used the configured
path, foreign keys, full synchronous writes and a 600 ms lock wait.

| Command | Result |
| --- | --- |
| `npm run lint` | Passed. |
| `npm run typecheck` | Passed. |
| `npm run build` | Passed. |
| `npm test` | 28 passed across the application, including the file-backed staff contract, lifecycle, guest projection and contention cases. |
| `npm run test:e2e` | 48 passed. Six original-link cases for Staff T025 and Ordering T034 were skipped pending Tracking. Chromium required execution outside the macOS process sandbox. |

## Real checkout and kitchen handoff

The combined [Staff T026 and Ordering T033 exercise](../../tests/e2e/staff-shift.spec.ts) used a real
two-line checkout just before closing. After the receipt rendered, Luis started a fresh authorized All
read. The receipt number and internal ID each appeared once in the response, and the number appeared
on one rendered ticket. The opening entry was Received at revision 0 with the acceptance instant.
Repeating the same checkout produced the same number and private link, with one opening entry.

Luis opened the oldest Received ticket. The staff view and response matched the receipt's pickup
number, acceptance time, names, quantities, unit amounts, subtotals and total. A fresh All read preserved
the comparison after the ticket reached Preparing. Renaming, repricing and marking the current dish
sold out preserved the accepted snapshot. After close, Luis marked both meals Ready and checked their
different quantities. The scripted counter handoff preceded Mark Collected. The matched ticket
gained one Collected event with Luis and the controlled server instant. The similar ticket stayed
Ready with identical stored history. Return restored Ready and focused the surviving ticket at the
previous place. A new All read retained the collected number once with the same terms and opening
entry. The staff queue and detail payloads omitted both bearers.

## Local verification of staff decisions

- **Access and reads.** Direct requests distinguished authority, protocol errors and unavailable
  storage from a current empty result. The loopback browser used the fixed eight-hour, host-only
  cookie. A direct configured-HTTPS test checked the Secure attribute. Browser checks exercised
  the seven filters, numeric ties and the earlier service day, stale and superseded results, focus
  fallback, delayed replies, offline expiry, shared-cookie employee changes and sign-out
  acknowledgement loss. The isolated missing, empty and incompatible file cases returned unavailable.
  Reopening the intact file preserved the accepted record and attributed history.
- **Lifecycle and privacy.** A 25-case source/target matrix produced six permitted changes and
  19 rejections. Blank reasons and unconfirmed cancellation left the record intact. An event-insert
  failure rolled back the order update. Staff completed existing tickets starting at each active
  status after close. The shared guest projection kept the accepted meal and exposed the exact reason
  only on committed Cancelled. Disabled employees' historical attribution survived.
- **Uncertain or competing updates.** A cancellation chosen at Preparing conflicted after Elena
  marked Ready, including when Luis had already seen the refreshed Ready detail. It took a new
  confirmation to cancel. Dropped Mark Ready responses identified Luis and Elena in separate runs
  from the event immediately after the chosen revision. Elena's case included later collection.
  Failed and incomplete history reads left the outcome uncertain. Lost collection after commit
  was reconciled by an authorized read after same-tab sign-in. Before delivery, a Ready read reported
  absence only as of the check. A fresh collection choice committed once, and the delayed original
  request conflicted. When Elena's cancellation won after a scripted handoff, both the direct
  conflict and the recovery read directed Luis to the operator with the number and completed
  handoff. Repeated checks sent GETs and added zero events.
- **Keyboard and browser checks.** Scripted checks exercised named controls, focus entry and Escape
  dismissal in the cancellation dialog, caret during refresh, return focus and scroll position,
  and protected content in the accessibility tree. These are automated observations.

### Synchronized writers

Each pair used a fresh ticket and two worker threads with independent connections to one file.
The workers waited at the same source revision. The test compared each response with the winner's
stored event and checked a concurrent detail read for coherent revision and history.

| Pair | Samples | One 200, one 409 and one attributed event | Losing old revision added zero events |
| --- | ---: | ---: | ---: |
| Preparing → Ready versus Ready | 34 | 34 | 34 |
| Preparing → Ready versus Cancelled | 33 | 33 | 33 |
| Ready → Collected versus Cancelled after scripted handoff | 33 | 33 | 33 |
| **Total** | **100** | **100** | **100** |

## Original-link integration (T025)

Passed four production-route browser cases during the December 4 Tracking pass. Separate staff
sessions and an independent guest profile followed the original checkout-issued link through
Received, Preparing, Ready and Collected. The combined two-order exercise kept the similar meals
distinct, withheld B’s cancellation draft, then showed the exact reason and labeled demo contact
after the committed cancellation. Both final links reopened after close. Additional cases cancelled
from each active state, including a coworker’s cancellation winning after a scripted handoff.
Guest responses excluded staff identity, history and draft data. Terminal guidance ended pickup.
[Shared local evidence and physical-device status](../003-private-tracking/review-evidence.md#browser-integration)

## Outstanding observations and handoffs

| Task | Remaining observation and verification asset |
| --- | --- |
| T027 | Observe the unaided counter exercise, wrong-quantity and stale-Ready decisions, actual handoff, returned position and the original link using [quickstart §4](quickstart.md#4-what-requires-observing-an-employee-at-the-counter-sc-01-and-sc-05). |
| T028 | Observe keyboard-only and screen-reader participants on supported tablet and desktop layouts. Capture missed announcements, assistance and the perceptual checks using the same quickstart. |
| T029 | Operations owns the Railway HTTPS installation and intact volume. Use [quickstart §3](quickstart.md#3-what-requires-railway) for the separate restart, redeploy and missing-storage cases. Each drill needs its own full-resumption observation and duration. |
| T030 | Use [quickstart §5](quickstart.md#5-measure-the-proposed-queue-targets-sc-06) with the integrated Tracking workload. The 2-second and 5-second thresholds and their 95% targets remain unmeasured. |
| T031 | Local verification, including original-link integration, is recorded here. Add physical-phone, Railway, workload and participant observations when their prerequisites are met. |

## Operations pass handoff (T031)

The [Operations verification record](../004-restaurant-operations/review-evidence.md#original-ticket-and-distinct-checkout)
adds three isolated production-route drills to the local T025/T026 evidence. Each recovered
original **001** through the same guest link, attributed Ready to Luis and Collected to Elena,
and observed a distinct receipt **002** once as Received in All started after confirmation.
Restart, missing path and zero-byte path have separate results there, along with separate
omitted-ticket and failed-read trials. The local integrated command results are in the
[Operations environment record](../004-restaurant-operations/review-evidence.md#environment-and-checks).
The physical handoff/device, Railway access and volume, timed queue workload and participant
observations above remain open.
