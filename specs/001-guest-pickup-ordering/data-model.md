# From a cart to a restaurant ticket

## Browser records

| Record | Fields and lifetime | Rule for changing it |
| --- | --- | --- |
| Editable cart | Revision and one row per stable dish ID with display name, last seen unit price and positive whole quantity. Retain across navigation and browser close while origin storage survives. | Add increments an existing row. Reconcile rows with the live menu at review, retaining removed dishes by saved name. Keep raw quantity input distinct from committed quantities. |
| Reviewed basket | Ordered rows with dish ID, reviewed name, quantity, unit CRC, subtotal and total. | Derive integer amounts with checked arithmetic. A review displays the whole agreement. If the cart revision changes, require another review. |
| Pending attempt | Random 32-byte browser-generated bearer secret, frozen basket and originating revision. One active attempt per browser ordering context. | In one IndexedDB read/write transaction reread the revision and current pending state, then save before sending. On save failure keep review editable and explain how to retry saving. Send only after the transaction completes. Another tab observing an existing pending record opens recovery. |
| Confirmation | Local receipt ID, accepted number, immutable lines/total, tracking URL, last observed status and guidance, optional successful read time. | In one transaction save the receipt, retain its local route and clear only the matching pending attempt and purchased cart. Use a non-secret local receipt reference in same-tab navigation. Further edits and placements leave past receipts intact. |

On definitive rejection, replace the matching pending record with the editable selection and its recorded correction in one transaction. Re-read authoritative browser state on page entry, return and cross-tab updates. Apply late responses only to their matching attempt. If a local transition fails, keep the durable pending record, show what is known in the active page and retry the local save before beginning a new checkout. Receipts can be copied from memory even when local saving fails. A cleared browser can still open a separately saved tracking URL.

### Returning without a connection

Install the public offline shell when the guest first opens the menu. Cache its complete asset set before activating the worker. On a return to ordering with an unresolved attempt, the shell reads the frozen selection from IndexedDB and offers Check order and Retry safely. Returning or reconnecting may read the decision. Submitting the saved basket requires the guest to choose Retry safely. On the confirmation route, show the saved receipt for that order and identify its status and guidance as last known. Both views use public assets and local records. Exercise a short first visit as well as an already-controlled tab. When the browser cannot retain the shell or receipt, surface the save-link instruction on acceptance. On an online return or visibility change request the current projection, discard superseded reads and update the receipt only after success.

## Restaurant records on disk

| Entity and ownership | Fields and relationships | Integrity rule |
| --- | --- | --- |
| Installation, restaurant, weekly interval, dish (operations) | Expected installation identity, schema version, restaurant zone, pickup and contact text, hours by weekday, stable dish ID, group/display order, name, description, integer CRC price, availability. | Ordinary startup opens the configured existing file without create and verifies identity/schema/readiness against expected installation settings. Missing or inconsistent data makes ordering unavailable. A valid empty menu or schedule remains a meaningful restaurant state. |
| Checkout decision (ordering) | Primary key is the digest of the per-attempt bearer secret. Canonical reviewed selection, outcome, decision instant, and either correction detail or unique order FK. | One terminal row per attempt. A rejection stores all reasons and the observed changed terms. An acceptance refers to exactly one ticket. Neither outcome can be replaced. Absence of a row on check means unresolved. |
| Order (created by ordering, subsequently fulfilled by staff) | Internal ID, unique human-readable pickup number, accepted UTC instant, exact total CRC, status initially Received, unique random tracking token. | Number allocated by database uniqueness across orders. Store time as an instant, display in restaurant zone. Accepted identity, token, time and amounts remain fixed. |
| Order line | Order FK, display position, original dish ID and accepted name, quantity, unit CRC, subtotal CRC. | Unique dish per order. Accepted snapshot survives rename, deletion and price changes. History reads never depend on a join to a live dish. |
| Initial lifecycle event | Order FK, Received and acceptance time, originating action is guest checkout. | Written with acceptance. Staff own further history, revisions and customer-visible cancellation reasons. |

## Decision boundary

1. At the HTTP boundary parse and validate the representation. Keep protocol errors separate from a durable restaurant decision. Canonicalize reviewed rows with stable IDs and deterministic ordering for equality. Enforce positive whole quantities, one row per dish and safely representable integer money/products/sums at both boundaries. Recompute rather than trusting subtotals.
2. On submit or retry open the verified installation and take a write reservation with `BEGIN IMMEDIATE`. Look up the digest first. A matching terminal row wins before current hours or menu checks. With different well-formed lines under a decided key, explain the mismatch, return the original authorized outcome and never process the different basket. A check only reads a consistent snapshot.
3. For an undecided attempt, sample server time after obtaining the lock, read the schedule and every selected dish in that transaction, and compare current availability, identities, names and prices with review. Validate the exact total against server-computed lines. A missing dish, changed terms or closed service yields a recorded rejection with specific corrections. Operator availability changes serialize on the same database.
4. If all checks pass, generate the pickup number and a cryptographically random 32-byte tracking token, persist the order, lines, opening history and accepted decision, and commit. Database constraints protect uniqueness. Publish success or definitive rejection only after durable commit. Rollback leaves no partial ticket. On ambiguous storage/commit errors return unknown unless a fresh authoritative read proves the outcome.
5. Project accepted snapshots together with status from a consistent read. Recovery never resets staff progress. A new deliberate order uses a fresh secret, even for the same dish quantities.

Keep transactions short with no network calls inside them. A bounded busy timeout limits how long the Node process waits on another writer. Verify memory, lock contention and latency on the intended service under the quickstart workload.
