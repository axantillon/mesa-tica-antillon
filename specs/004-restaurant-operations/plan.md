# Implementation plan — Restaurant setup and shift operation

**Branch** `plan/restaurant-operations` · **Date** 2026-12-04 · **Status** Phase 1 design for review  
**Specification** [Restaurant setup and shift operation](spec.md)

## Can I open for the first shift?

The reviewer deliberately initializes the database and starts the app. The menu opens with the supplied restaurant, hours and dishes. Luis and Elena sign in with separately generated credentials. Restart against the same data before the first sale. A current, successful All read with zero rows confirms a healthy empty queue. It also gives the operator a check before accepting real work.

For this first release, Ordering implements the shared schema and deliberate local first setup. Operations verifies that installation and completes its operator and deployment behavior. It supports checkout, fulfillment and private tracking from the first order. Ordinary startup opens the configured SQLite file without creating it and checks the supported schema and required restaurant settings. Missing, empty, unreadable or unsupported data yields unavailable responses and an operator diagnostic. Restore the original path or mount, then repeat the shift check. Running setup again on the initialized database confirms it is already initialized and preserves settings, credentials, menu flags, tickets, checkout decisions, links and history. [Setup and runtime contract](contracts/operations.md#setup-and-runtime) · [Local walkthrough](quickstart.md#1-open-the-restaurant)

## What can the kitchen promise guests right now?

An operator with local or Railway shell access sets an existing dish to `sold-out` or `available`. A successful command prints the dish name and resulting state each time. A fresh menu still lists sold-out Chicken casado at ₡4,500 and prevents adding it. The kitchen fulfills chicken it already accepted using the ticket's original meal and price.

A valid new submission checks current hours and available dishes inside the same SQLite write boundary that serializes the operator's change. A reviewed chicken-and-tea basket submitted after the change returns its recorded correction, keeps both rows editable and creates zero orders. An existing attempt decision takes precedence over current hours and availability. After chicken returns, retrying that rejected attempt still returns the correction. A fresh deliberate review and submission gets its own decision. [Availability contract](contracts/operations.md#change-availability) · [Ordering decision boundary](../001-guest-pickup-ordering/data-model.md#decision-boundary) · [Availability walkthrough](quickstart.md#2-change-availability)

## After an interruption, can we finish the orders we accepted and reliably take the next one?

Begin with the restaurant's local schedule. At 10:00 AM new checkout opens. At 9:00 PM new checkout closes as scheduled. During closure the menu and editable basket remain usable when reachable, and existing orders can be recovered, tracked and fulfilled. During posted hours the operator distinguishes confirmed unavailability, verified ordering and an inconclusive check. Staff distinguish an initial failure, last-known rows with their successful check time, and a current empty read.

Restore service with the original data. Compare current staff detail with the pre-interruption ticket field by field. Recover the guest's original pending attempt and match its number and link to exactly one Preparing ticket. Through the original private link see Preparing with wait guidance, then Ready with pickup and payment instructions, then Collected after handoff. Confirm each staff change once in history and check that the guest projection keeps staff details private.

Submit a distinct checkout and wait for the guest's new number. Only then initiate a fresh authorized All read. The new number must appear once as Received and the original ticket must still be Collected. A successful All read omitting the number verifies the guest receipt and shows that the kitchen view was missing that ticket at the time of the read. A failed read leaves kitchen receipt unknown. Keep any existing fulfillment and tracking findings. In the first case check the All filter and application origin and repeat the read for the same receipt. In the second restore the queue connection or reauthenticate and repeat that read for the same number. Confirm full resumption only when every required observation succeeds. [Operator check](contracts/operations.md#check-ordering-and-resume-a-shift) · [Interrupted shift walkthrough](quickstart.md#3-run-an-interrupted-shift)

## Technical context and project structure

| Area | Planned design |
| --- | --- |
| Application | Use the shared application scaffold, tooling and installation delivered by Ordering. One TypeScript Next.js App Router app on Node.js 24, React and ordinary CSS. Use the [shared frontend and tooling plan](../001-guest-pickup-ordering/plan.md#shared-frontend-and-development-tooling) for app-facing views. Operator setup and availability commands remain shell interfaces. Keep the existing same-origin guest, staff and tracking contracts. Pin compatible dependencies and runtime during implementation. |
| Storage | Shared file-backed SQLite via `node:sqlite`. Short transactions, bounded write contention, durable commits and one copy of accepted orders. |
| Environments | Local loopback HTTP with configurable listener, port, origin and data path. Railway runs one application instance with one persistent volume and public HTTPS. |
| Verification | Review file-backed route and transaction behavior, browser workflows, independent hosted restart and redeploy drills, and an observed unaided walkthrough. Five minutes is the proposed routine-restart target. |

| Proposed location | Responsibility |
| --- | --- |
| `src/restaurant/`, `src/db/` | Seed data and hours, existing SQLite open and validation, repeat setup and availability flag. |
| `src/operations/` | Operator commands for setup, diagnostics and availability. Call shared restaurant and database logic. |
| `src/app/`, `src/ordering/`, `src/staff/`, `src/orders/`, `src/tracking/` | Shared application entry points and consumer contracts for current menu, checkout, queue, detail and private tracking. |
| `tests/` | Real file-backed coverage and browser exercises with controlled clock and selective response loss in the test harness. |

## Constitution check

| Principle | Before design | Phase 1 design review |
| --- | --- | --- |
| I. Honor accepted work | Guests and staff rely on the accepted meal and fulfillment history. | Write serialization lets a new checkout see the current promise. An existing decision, meal snapshot and history remain binding. Setup repeats without changing them. |
| II. Recover from the recorded outcome | The operator must distinguish an outage, a pending attempt and a current result. | Read-only checks, recorded retry outcomes and current staff/guest views let each role reconcile the same work. The post-confirmation All read defines what can be said about the next ticket. |
| III. Limit access to the task | Shell operators, employees and guests have distinct authority. | Availability and setup use shell permissions. Staff retain scoped cookie access and equal fulfillment rights. The original guest link exposes a single public projection. |
| IV. Make the next action understandable | A reviewer needs to recognize success, wait, or choose a recovery step unaided. | Persistent text and timestamps distinguish current, stale and failed views. The quickstart observes the next action at setup, sale correction, interrupted fulfillment, and both split recovery results, including keyboard and screen-reader use. |

Both design gates pass. Behavioral, hosted, participant and timing evidence will come from the [quickstart](quickstart.md).

## Requirement coverage

| Question | Requirements and review outcomes | Evidence walkthrough |
| --- | --- | --- |
| Open the first shift | FR-01, FR-02, FR-05, FR-08 · SC-01, SC-04, SC-05 | Fresh defaults, healthy empty restart, nondefault configuration, distinct employee attribution, populated repeat setup, independent storage-loss cases. |
| Promise the next meal | FR-03, FR-04 · SC-02 | Explicit setter in both directions, rejection and preserved basket, accepted-ticket continuity, unchanged retry outcome, authorization. |
| Resume the shift | FR-06, FR-07, FR-08, FR-09 · SC-03, SC-04, SC-05, SC-06 | Schedule and queue evidence, same-ticket recovery, split results, actual Railway volume and HTTPS, independently measured restart and redeploy. |

[Design decisions](research.md) · [Data model](data-model.md) · [Operations contract](contracts/operations.md) · [Validation guide](quickstart.md)
