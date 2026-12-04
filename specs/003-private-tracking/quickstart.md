# Verify a guest’s pickup decision

Use this guide once ordering, fulfillment and tracking are implemented together. Record build, environment, browser/device, restaurant-local date and time, starting state, expected and observed result for each run. Use order aliases A and B in shared evidence. Omit credentials, private URLs, headers and identifying session data. All checks and targets below await observation.

## Prepare a local shift

Use Node 24 with npm, a new writable data directory, the configured demo restaurant and an authorized local staff account. From the repository root the planned commands match the ordering and fulfillment quickstarts.

```sh
export MESA_DB_PATH="$PWD/.local/tracking-review/mesa.sqlite"
npm ci
npm run db:init -- --new
npm run dev -- --hostname 127.0.0.1 --port 3000
```

Open the menu and staff page on the same configured local origin in separate browser profiles. Run the planned file-backed route/state checks with `npm test` and browser checks with `npm run test:e2e`. For the second-phone exercise use a reachable configured guest origin in the issued links, or the Railway HTTPS review deployment. A loopback URL on a second phone points to that phone. Use ordinary test orders during service hours or a controlled local restaurant clock. [Ordering quickstart](../001-guest-pickup-ordering/quickstart.md) · [Staff quickstart](../002-staff-fulfillment/quickstart.md)

Through checkout place **A**, two Chicken casados and one Iced tea (₡10,000), then **B**, one Chicken casado and two Iced teas (₡6,500). Save the full links and the two confirmations privately. Record actual numbers, acceptance instants and line values. Use distinct contexts for the ordering browser, the independent guest and staff. Keep the guest page open during staff changes.

## 1. Is this my meal? · Local direct checks and a second device · SC-01

| Exercise | Evidence to compare |
| --- | --- |
| Open A and B separately on a phone that placed neither order. Also use a direct HTTP test client with no cookies. Send each bearer to the fixed GET. Reload each confirmation. | Each 200 and screen shows only its associated number, local submission time, every accepted name, quantity, unit price, subtotal, total, and coherent status/guidance/check time. Compare each to its own receipt. The guest can explain who else can view it. Inspect the response field list against the [contract](contracts/tracking.md). |
| In an isolated local fixture, change a current menu price, rename or remove a purchased dish after acceptance, then repeat the reads. | Both original receipts still reconcile line by line. Check the same values again after collection and cancellation. |
| Open the shell without a fragment, a malformed link, a well-formed unknown token and a link containing only an actual pickup number. Try a number that belongs to neither order. Also try a missing bearer, checkout credential and staff cookie alone on the tracking endpoint. | Same generic link correction and zero order information. After a previously successful view, its meal, check time and live text disappear. The shell itself contains no private data. |
| Using only A’s bearer, supply a selector for B to the tracking GET. Request staff queue, B’s staff detail/history and a validly formed staff change without a staff session. Try editing, cancelling and advancing via mutation methods on the tracking endpoint. | Selector rejected, staff reads/writes denied, tracking mutation methods rejected. Inspect raw replies, including errors, for another meal, employee names, internal history, drafts, credentials or diagnostics. |
| With staff activity paused, read both tickets and histories before and after the direct attempts and repeated valid GETs. Inspect private cache headers, network request targets, public HTML and redacted application logs. | Identical ticket count, revisions, events, accepted fields and statuses. Only the public shell/assets can be cached. No secret in request URLs, referrers or diagnostics, and no guest data cached by the service worker. |

For a file-backed integration check, pause a tracking read after it reads Preparing and before it finishes assembling the public response. Start a staff cancellation on a separate connection, then let the paused read finish. That read must return Preparing with waiting guidance and no cancellation reason. Wait for the cancellation to commit. A new read must return Cancelled with the exact confirmed reason and no instruction to collect or pay.

## 2. What should I do at pickup? · Local staff and open guest page · SC-01, SC-02

1. Observe A as Received. With staff signed in separately, mark A Preparing, then Ready. Between commits wait for each result on the open guest page and compare with a fresh staff detail. Record the spoken and visible next step. Both waiting states say to wait for Ready and pay at collection. At Ready the guest can find the Mesa Tica pickup counter, A’s actual number and payment at collection in one place.
2. Record Collected after the demo handoff. The open page shows handoff complete. Reopen A’s full link in a new guest context after closing. Check the original meal and total, and the absence of any further collection or payment instruction. No “paid” assertion appears.
3. Start B Preparing before closing. Draft a cancellation reason in staff detail and let the guest check again. Inspect a direct guest response while the draft is open. B still says Preparing and to wait. After closing, have staff confirm cancellation, e.g. “Kitchen equipment failed.” The open page now shows Cancelled, the exact confirmed text, no meal to collect and `demo-contact@example.invalid` labeled “Demo contact — not monitored.” Reopen B’s link after closing and compare the final summary and reason. Recheck both confirmations against their respective guest reads.

## 3. How current is it? · Local controlled responses · SC-02

Use a controllable clock and transport in browser tests. Resolve actual fixture snapshots in a chosen order, including a completion delivered after cancellation of its request. Inspect the rendered page, its accessible text, live-region changes, successful check time and focus throughout. A comparison of only the final screen can miss a transient instruction.

| Sequence | Required observation |
| --- | --- |
| Load the public shell, hold the first valid-link GET, then time it out. Repeat with a 503 or unreadable reply. | Checking → updates unavailable, automatic retry. No confirmed meal, guidance or successful check time. On a valid success the full snapshot first appears. |
| Successfully read Ready, then fail the next check. Restore the connection while forcing another 503, then allow an unchanged Ready success. | Failure retains A’s meal, number and original check time. In words available visually and to speech, the meal **was** Ready, current readiness is unknown and directions to show A’s number/pay were the last instructions. Reconnection, pending and failed checks leave this qualification intact. Only the new success clears it, advances the check time and announces current Ready guidance once. Another unchanged success advances the time quietly. |
| Repeat success → failure at Received, Preparing, Collected and Cancelled. Then restore service. | Each prior status retains its own qualified instructions and original check time. Cancelled retains the accepted reason and labeled contact. No final view adds a payment or pickup prompt. |
| Suspend checks on a hidden Ready page, record Collected in staff fulfillment, then resume the same page with its first new read delayed. | Inspect the view before releasing the read. Earlier pickup instructions are visibly and audibly identifiable as last known. The original check time stays in place. Release the read and verify current Collected guidance with no further pickup or payment prompt. |
| Hold an older Ready read. Record Collected. Trigger a newer read on resume/reconnect, render Collected and release the delayed Ready result. Repeat with a failure after Collected before releasing Ready. | Collected and its successful check time survive both releases. A later warning stays visible in the second run. Zero obsolete pickup/payment prompts, including momentary renders and live announcements. Repeat with an older failure or invalid result after a newer success. |
| While A is Ready, hold an A refresh. Switch the fragment to B in the same tab and hold B’s first read. Force B’s first timeout, then release A’s result. Repeat with late A failure and invalid result, and navigate A → B → A with an old A response still pending. | At each switch the former meal, status, warning, time and live content clear immediately. A late result produces no visible or announced change. B’s first timeout remains a first failure. Only B’s own current success may populate B. Returning to A requires a read for the new opening. |
| In an isolated established installation, make the expected database unavailable by using a missing or empty data location. Reopen an original valid link, and refresh a previously successful page. Restore the original intact store. | First read reports unavailable, prior success becomes last known. Neither becomes “invalid link.” Ordinary startup creates no substitute restaurant. A new successful read after restoration recovers the correct meal. |

## 4. Observe the deployed service · Railway and Q-TRACKING

On one Railway application service, verify HTTPS, the configured listener/port, and that the actual SQLite path is on the attached persistent volume. Open a disposable link on another device and inspect both application logs and Railway HTTP logs for that visit. Verify the page and API request paths are fixed and neither log contains the bearer value. Record the outcome without copying credentials.

Run the following check twice. First restart the service with its volume intact. For the second run, redeploy the service with the same volume. Complete and record each run before starting the next.

1. Before the interruption, create fresh review orders through the normal guest flow, save their links privately, and record the accepted terms and current staff state for each. Include orders in Collected and Cancelled and one that can still advance.
2. Perform the interruption for this run. On another device, reopen the original links and compare every accepted field and recorded state with the before record. Verify the final instructions for Collected and Cancelled and the exact confirmed cancellation reason.
3. With the active order’s guest page open, advance it in a staff session and observe the committed transition on the guest page. Record the deployment identity, mount and database path, interruption, and recovery observations for this run.

A successful local restart establishes local behavior only.

For the proposed **Q-TRACKING** target run a 15-minute rush starting with 20 active tickets. Keep 20 guests browsing/checking out, 20 guest tracking pages open and three staff sessions working the queue. Spread 30 distinct valid orders across the interval and verify each accepted number appears exactly once in All. Exercise saved staff changes on watched tickets throughout. Record build, service/volume, device and connection conditions, foreground/background state, workload counts, poll cadence and failed requests. Report local and hosted measurements separately.

- Timestamp each committed change and the first matching status **and guidance rendered** on its open guest page, using a common clock or calibrated clocks. Preserve samples for each expected observation. Target at least 95% within five seconds on functioning connections. Count missing or superseded-before-display observations as misses, and report numerator, denominator, latency distribution and missing count.
- Interrupt an already successful Ready view. With service available, restore connectivity and measure from reconnection to the first current snapshot rendered with its warning cleared. Target within five seconds. Record elapsed time for each trial, including one unchanged Ready and one status changed while offline. Also reconnect while reads still fail. The warning and original time must persist until an applicable success.

## 5. Observe guests · SC-03 and Q-USABILITY-TRACKING

Give a keyboard-only user and a screen-reader user a saved link in their usual browser. Include phone and desktop, with a real staff user or facilitator committing changes in another session. Ask “Which meal is this?”, “How current is what you know?” and “What would you do now?” For an ordinary pickup, give the participant a link on a phone that placed neither order while that meal is already Ready. Ask them to use it to pick up their meal. Record what they identify and do unaided before asking about the counter, pickup number or payment. Compare the number and meal they chose with the original confirmation.

Observe initial loading and failure, a successful wait, Ready, stale Ready, reconnection with reads still failing, recovery to unchanged Ready, and both final outcomes on separate orders. Ask the guest to explain the cancellation and identify the contact label. During updates keep keyboard focus on an existing control or link and have the screen-reader user read the meal. Check focus, reading position, active selection/input where present, and the exact spoken information. Observe release of a superseded result while listening. Record missed or repeated announcements, any obsolete pickup prompt, mistaken decisions and assistance. Inspect readable contrast, visible focus, labeled controls, usable targets and reflow at enlarged text on a narrow display. Repeat with reduced motion and applicable transparency settings. Functional checks can establish the rendered state. Understanding requires these observations.

Measure the separate proposed **Q-USABILITY-TRACKING** target on phones with ten people with basic smartphone skills. Assign saved links across wait, collect and ended cases. Start timing when each person opens the link. Ask what status they see and whether they should collect now. Stop when both answers are given. Record assigned state, both answers, elapsed seconds and assistance for each person. The target is at least nine of ten answering both correctly, unaided, within 15 seconds. Report the observed fraction and any errors alongside the qualitative accessibility findings.
