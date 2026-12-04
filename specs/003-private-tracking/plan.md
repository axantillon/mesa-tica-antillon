# Private pickup-order tracking

**Branch** `plan/private-tracking` · **December 4, 2026** · **Reviewed for task generation**

[Feature specification](spec.md) · [Mesa Tica constitution v1.0.1](../../.specify/memory/constitution.md)

## Is this my meal? · C1

Helen opens her saved link on another phone. Without signing in, she sees pickup number **1042** in this example, when she submitted it in Costa Rica, and the meal the restaurant accepted. Two Chicken casados at ₡4,500 each come to ₡9,000. One Iced tea at ₡1,000 brings the accepted total to **₡10,000**. On the first successful read, the meal appears with its recorded status, matching next step and last successful check time. If the kitchen has already marked it Ready, she sees where to go, which number to show and when to pay on that first view. The page tells her, “Anyone with this link can view this order. Keep it private.” She can give the number to staff at the counter. Opening the link and checking repeatedly leave the ticket and its history untouched.

Checkout issues the shareable `/track#<token>` link. The browser loads a public page and sends the fragment token only as a bearer credential to the fixed same-origin `GET /api/tracking`. Confirmation uses that same read. Read the accepted lines in their original order and the committed fulfillment state together. Repricing or removing the casado tomorrow leaves Helen’s receipt readable on either phone. [Ordering contract](../001-guest-pickup-ordering/contracts/ordering.md) · [Guest read contract](contracts/tracking.md)

## How current is this information? · C2

Helen leaves the page open. It first says “Checking your order.” Each successful check shows the recorded status, its next step and the date and time of that read together. Label the separate meal timestamp “Order submitted.” When staff mark the meal Preparing, the next successful check explains that the kitchen is working and Helen should keep waiting.

Poll on opening and two seconds after each settled attempt, including failed checks and checks of final orders. Use one timer and one active request, with a four-second deadline. Check immediately on reconnection or return to a visible page. If checks stopped while the page was hidden, label the retained status and instructions as last known on return, including while that first read is pending. The browser can throttle background timers. This design reuses the initial GET for all updates and gives the five-second target room for a database read and rendering. Measure that margin under load. [Alternatives and rationale](research.md)

| What happened on this link | What Helen sees and hears |
| --- | --- |
| Missing, malformed or definitively unknown credential | “Check the full saved link.” Clear any prior order, instructions, warning and check time. |
| First check times out or the service cannot verify its data | “Updates are unavailable. We haven’t confirmed this order’s status. We’ll check again.” Keep checking, with no meal, status, payment direction or check time to present. |
| A check fails after Ready was confirmed | “Updates unavailable. At 12:14 PM, order 1042 was Ready. We don’t know whether it’s ready now.” Keep the accepted meal. Label the earlier guidance in the past tense, e.g. “At that check, the instructions were to collect at the Mesa Tica pickup counter, show 1042 and pay at collection.” Apply the same last-known treatment to every status. |
| Connection returns or another attempt starts | Keep the uncertainty and original check time through pending reads and further failures. |
| A current read succeeds | Replace the whole snapshot and clear the warning together. If Ready is confirmed again, give the new successful check time and announce recovery with the Ready instruction. If Collected has been recorded, announce handoff and remove the pickup prompt. |

A result belongs to one opening of one link and one request. Accept it only while both still match the active page. On a link switch, clear the former meal and announcement before checking the new link. A late Ready result after Collected may change neither the visible page nor its spoken message, even if a newer failure has since marked Collected stale. [State and request rules](data-model.md)

## What should I do about pickup and payment? · C3

| Confirmed status | Answer at the last successful check |
| --- | --- |
| Received | The restaurant received the order. Wait for Ready. Payment is due at collection. There is nothing to collect or pay now. |
| Preparing | The kitchen is preparing the meal. Keep waiting for Ready. Pay at collection. |
| Ready | “Collect at the Mesa Tica pickup counter. Show your order number and pay at collection.” Show **order 1042** beside this instruction for Helen’s ticket. |
| Collected | The meal has been handed over and pickup is finished. Keep the accepted meal and total. The page gives no further collection or payment instruction. |
| Cancelled | The restaurant cancelled the order. There is no meal to collect. Show the exact confirmed reason and `demo-contact@example.invalid` labeled “Demo contact — not monitored.” Keep the accepted total and omit pickup and payment instructions. |

At the counter Helen shows 1042 and pays at collection. Staff record Collected after handoff. For a different ticket, a staff member may draft a cancellation while the guest still sees Preparing. The reason becomes public only when staff commit Cancelled. After the restaurant closes, staff can finish either ticket and the same link can still be opened to see its outcome. The total always describes the accepted purchase. Fulfillment supplies no payment record. [Fulfillment contract](../002-staff-fulfillment/contracts/fulfillment.md)

Use English headings for meal and progress, with persistent, adjacent text for status, freshness and instructions. Update these elements in place. A concise polite status region announces a change in status, first failure, loss of freshness or recovery without moving focus. Quietly update the readable time on routine unchanged success. Keep the page usable by keyboard and at enlarged text sizes on a phone. Test actual decisions and what users hear. [Guest experience](../../context/experience.md) · [Verification quickstart](quickstart.md)

## Technical context and project structure

One TypeScript Next.js App Router application on Node 24 serves React, ordinary CSS and same-origin Node route handlers. Use the shared file-backed SQLite database through `node:sqlite`. Local operation uses a configurable file path, host and port. Railway uses one application service, HTTPS and the same schema at `MESA_DB_PATH` on its attached persistent volume. Check that the configured database is usable before treating an absent token as unknown. Service hours govern new orders only. Compose the receipt, freshness warning and pickup guidance from the components and theme in the [shared frontend and tooling plan](../001-guest-pickup-ordering/plan.md#shared-frontend-and-development-tooling). Keep status and freshness adjacent in visual and spoken reading order.

| Proposed source boundary | Responsibility |
| --- | --- |
| `src/app/track/`, `src/app/api/tracking/` | Public page and fixed uncached guest read. |
| `src/orders/`, `src/db/`, `src/restaurant/` | Shared accepted-order projection and guidance, verified storage and public restaurant settings. |
| `src/tracking/`, `src/ordering/` | Open-link reader, view state and accessible progress display. Confirmation reuses the reader and preserves ordering’s saved receipt. |
| `tests/` | File-backed projection and authority checks, controlled response ordering, and browser journeys with separate staff and guest contexts. |

## Constitution check

| Principle | Gate before design | Gate after design |
| --- | --- | --- |
| I. Honor accepted work | Helen must recognize the meal she purchased through menu and shift changes. | Immutable accepted lines and number survive repricing, both final states and restart with intact data. Staff alone record fulfillment. |
| II. Recover from the recorded outcome | A guest needs to know when the restaurant last confirmed readiness. | Read-only checks distinguish invalid, unknown freshness and current outcomes. Only the latest authorized successful read for this opening can restore current instructions. |
| III. Limit access to the task | Possession authorizes one guest view on any device. | Bearer resolves one order. Field selection and separate staff authorization restrict direct requests as well as page controls. |
| IV. Make the next action understandable | Guests must independently choose to wait, collect or recognize pickup has ended. | Stable focus, spoken and visible qualification of stale guidance, the actual pickup number and exact cancellation reason support the same decision across interfaces. |

Both gates pass at design review. The observations below remain open.

| Coverage | Evidence required |
| --- | --- |
| C1 · FR-01, FR-02, FR-03, FR-04 · SC-01 | Compare two links and confirmations on another device, check accepted terms after a menu change, and compare direct request results and durable records before and after attempted writes. |
| C2 · FR-02, FR-05, FR-06 · SC-02 | Exercise first failure, stale/recovered guidance, unchanged success, delayed results and link switches. Time staff commit through guest render on Railway under Q-TRACKING. |
| C3 · FR-03, FR-07, FR-08 · SC-02, SC-03 | Walk all five statuses with a staff session and open guest page. Observe keyboard and screen-reader users through failure and recovery. Measure Q-USABILITY-TRACKING with people. |

Review the [research decisions](research.md), [data model](data-model.md), [tracking contract](contracts/tracking.md) and [quickstart](quickstart.md) alongside this plan. Implementation, hosted timings and observed guest understanding are pending.
