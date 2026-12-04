# The accepted ticket and its history

## Persistent records

Extend the [guest ordering data model](../001-guest-pickup-ordering/data-model.md) in the same installation. Checkout remains the sole creator of orders. Both features use the same status names and revision convention.

| Record | Data and relationships | Invariant |
| --- | --- | --- |
| Order and lines | Existing internal ID, unique counter number, accepted UTC instant, exact total CRC, tracking token, ordered lines with original dish identity, name, quantity, integer unit CRC and subtotal. Add a nonnegative integer revision alongside current status. | An accepted order begins Received at revision 0. Its identifying fields and purchase terms are immutable. Group line summaries by order so the queue has one row per ticket. Sort by accepted instant ascending then the canonical pickup number ascending, with a consistent numeric order for numeric numbers. |
| Lifecycle event | Order FK, resulting revision, source status, resulting status, server UTC instant, source (checkout or employee), employee FK for staff, customer-visible reason for cancellation. Primary key (order ID, resulting revision). | Checkout writes event 0 in its own acceptance transaction using the acceptance instant and no employee. Every later revision has exactly one attributable staff event. Keep stable employee IDs and distinguishable staff labels through deactivation. Show history in revision order with local date/time. |
| Cancellation reason | The accepted Cancelled event holds the exact confirmed text. The current customer projection reads that event when status is Cancelled. | Require a string containing a non-whitespace character. Validate by trimming for the blank check only. Store/display the confirmed text as plain text. Other events carry no reason. |
| Employee | Operations provisions a unique login, stable employee ID, distinguishable staff display label, salted password verifier and enabled/fulfillment authorization. | Derive the actor exclusively from the current authorized session. Disabling an account preserves historical attribution. Fulfillment offers sign-in, sign-out and staff history. |
| Staff session | Digest of a cryptographically random 32-byte opaque token, a separate public session ID, employee FK and absolute server expiry. Generate a fresh token on sign-in and remove the session on sign-out. | Only the browser's HTTP-only cookie carries the raw credential. Look up the digest and enabled employee on every protected operation. Fixed eight-hour expiry is proposed to cover one shift with a known deadline. Polling never extends it. |

Migrate the shared schema through the installation's explicit setup/migration path. For an existing checkout-only Received ticket, associate revision 0 with its existing opening event, preserving its original time. For tickets with existing staff history, preserve event order, actors, reasons and times, deriving revisions only when the recorded chain unambiguously matches the current status. Verify unique numbers, opening event, contiguous legal transitions and final status before committing a migration. Report inconsistent data to operations. Synthesizing an employee or recreating a ticket would destroy the evidence staff need. Ordinary service opens the verified existing file and never initializes or reseeds it.

## Allowed transitions

| From | Employee action | To | Prerequisite |
| --- | --- | --- | --- |
| Received | Mark Preparing | Preparing | Preparation starts |
| Received | Cancel order | Cancelled | Confirm ticket and nonblank reason |
| Preparing | Mark Ready | Ready | Meal is prepared |
| Preparing | Cancel order | Cancelled | Confirm ticket and nonblank reason |
| Ready | Mark Collected | Collected | Staff verified number and meal and completed the handoff |
| Ready | Cancel order | Cancelled | Confirm ticket and nonblank reason |
| Collected or Cancelled | No permitted action | — | Terminal tickets remain readable |

The service enforces the state graph, authorization, revision and required cancellation fields. Mark Collected is the employee's explicit record of a physical fact. Inspection neither establishes handoff nor changes state. Any other edge, including repetition, reversal or skipping a state, leaves the ticket and history intact. Hours, ticket age and today's menu never participate in the fulfillment decision. [Shared lifecycle](../../design/diagrams/03-order-lifecycle.mmd)

## Decision and read boundaries

1. Parse the authorized request as specified in the [contract](contracts/fulfillment.md). Reserve a writer with `BEGIN IMMEDIATE` on the verified installation. Use a bounded busy timeout and keep all network calls outside the transaction.
2. Resolve the session/employee again within that transaction and require the action’s captured sign-in to match. Load the identified order. Compare the submitted source revision **before** checking whether the requested edge is legal from today's state. This makes a late handoff against a now-Cancelled ticket an explained conflict.
3. If the revision matches, validate the transition and its fields. Conditionally update exactly one order where ID, revision and source status match. Increment the revision by one. Insert the event for that revision with the same target, the resolved employee ID, server time and any confirmed reason. Protect the event with its unique key and foreign keys. Failure of either write rolls back both. A failed comparison never appends an event.
4. Build the accepted snapshot under the same lock, commit, then reply. Return a distinct conflict with coherent current detail to the authorized loser. If the lock deadline expires, report service contention. A storage failure or lost reply without proof of the commit takes the client into read-only reconciliation. No mutation is automatically retried.
5. Read queue, and separately detail plus all events, in fresh bounded read transactions. Each checks authorization and returns a single coherent snapshot with a successful check instant. A recovery read compares the event at the chosen revision plus one, recording who did what and when even if later events exist. An unchanged revision means no change visible **as of this read**. Reads append nothing. The guest projection uses its own authorization and reads status, guidance and any accepted reason consistently.

## State kept by the staff tab

| State | Scope and lifetime |
| --- | --- |
| Current view | Session generation, target/filter, request sequence, successful snapshot, check time and freshness. Keep protected snapshots in memory only while authorized. Render the check instant separately from acceptance and event times, all in America/Costa_Rica. |
| Action choice | Sign-in identifier, ticket ID/number, displayed status, source revision and target, captured together. Capture on first choice, including opening Cancel order. A confirmation uses its captured revision through background refresh. Dismissal, conflict, denial or resolution discards the choice. |
| Cancellation draft | Store the text in tab-scoped session storage keyed by employee identity and original ticket ID. Keep typing through a transient failure. On expiry hide the text, discard the pending confirmation and clear snapshots. Read the draft into the UI only after reauthentication as the same employee and a successful authorized read of the original ticket with history. Expose it for editing only when cancellation is permitted. Remove it on accepted cancellation, terminal resolution or explicit sign-out. If storage fails, retain the text in memory while authorized and explain the limit before the tab is lost. |
| Uncertain change | Keep the original ticket, chosen revision and target as a comparison reference for the read, never as a queued write. A handoff already completed stays physically complete. Preserve the recovery context across same-tab reauthentication without exposing its contents while locked. Resume with an authorized read. |

Drafts and comparison references are private to the staff workflow. They never enter checkout, guest projections, diagnostic logs or a background submission queue.
