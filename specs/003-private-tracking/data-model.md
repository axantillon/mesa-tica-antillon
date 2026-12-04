# Data behind one tracking page

## Durable inputs

Tracking adds a read of the existing installation. It needs no tracking table, event subscription or persisted guest check time. [Ordering records](../001-guest-pickup-ordering/data-model.md) · [Fulfillment records](../002-staff-fulfillment/data-model.md)

| Owner and record | Relationship and invariants used by the read |
| --- | --- |
| Operations · installation and restaurant | Check the configured file, supported schema and required settings. Read restaurant zone, pickup wording and labeled demo contact. Missing expected storage or required settings make a read unavailable. A closed service interval still permits reads. |
| Ordering · order | Each accepted order has one unique lookup token issued with 256 random bits, one unique display number, one acceptance instant and an exact integer total in CRC. Keep the token and number stable through fulfillment. |
| Ordering · accepted lines | One or more ordered lines per order. Select accepted name, positive integer quantity, whole unit CRC and subtotal CRC in recorded line position. Each subtotal equals quantity × unit CRC. Their sum equals total CRC. Menu identity, availability and current price have no role in this read. |
| Fulfillment · recorded state | Read the status committed for that same order. Received → Preparing → Ready → Collected. Staff may commit Cancelled from Received, Preparing or Ready with a confirmed guest-facing reason. Collected and Cancelled are final. |
| Fulfillment · public reason | Present exactly the recorded reason only in Cancelled. The guest never reads a draft. The staff write commits status and reason together. Staff accounts, change revisions and history stay on staff interfaces. |

The token lookup and all related reads share one short SQLite snapshot. Capture the server instant `checkedAt` when acquiring it. A read concurrent with a staff write observes the complete state on one side of the commit. Derive the guest guidance from that status, order number and public settings. Reject an incomplete or internally inconsistent projection as unavailable. Reopening after hours or after a restart resolves the same token against the intact installation.

## State held by the open page

| Value | Lifetime and meaning |
| --- | --- |
| Link generation | New identity for each opening, fragment change, back/forward switch or page restoration. A → B → A has three distinct identities. |
| Active attempt | Incrementing request sequence within the generation. A scheduled check starts only after the preceding one is settled. Immediate checks may replace a pending one. |
| Last successful snapshot | Immutable unit of accepted meal, status, guidance, conditional reason/contact and server check instant. Installed only on an applicable, validated success. An independently opened tracking link starts empty. |
| View state | Checking, invalid link, first read unavailable, current, or last known. A retry can be pending within an unavailable or last-known view. The network-online flag has no authority over freshness. |

1. On navigation, invalidate the old generation, stop its timer, abort its request and clear the old snapshot, check time, warning and live text as part of switching the view. Render only data owned by the current opening. Unmount/page exit invalidates pending work. A missing or malformed fragment immediately enters the invalid view.
2. Start each GET with the active generation and a new sequence. Give each attempt one terminal result. On supersession retire the old sequence before aborting it. On deadline settle as unavailable once and retire the request, even if its response body arrives later.
3. Before applying *any* result, check the generation, active sequence and pending state after body parsing. Ignore retired successes, denials, failures, deadline and cleanup callbacks in full. They cannot clear a current timer, schedule retries, change text or generate speech. Request order is local to the page and independent of timestamps.
4. On a valid 200 install the entire snapshot and freshness state in one update. On a definitive invalid result clear the snapshot and stop retrying until another link opens. On temporary failure keep the prior snapshot, if any, and qualify its guidance as last known. Retry automatically. The original check time survives failed attempts and reconnection. When resuming the same view after checks were suspended, qualify the retained snapshot at once and keep its check time until a current read succeeds. Routine foreground polls can leave a current view in place.
5. Update announcements only from transitions accepted by that same state change. Announce a meaningful change once, including recovery to an unchanged status. The inspectable current time can advance quietly. Leave focus, active input, text selection and reading position in place as the same order updates.

A restored ordering confirmation may already hold proof of acceptance and last-known information. Identify it as such while requesting the shared projection. Never invent a successful check time from receipt restoration, submission or staff change time. Opening a separate saved link cannot import that receipt as a successful tracking read. [Ordering confirmation](../001-guest-pickup-ordering/contracts/ordering.md)
