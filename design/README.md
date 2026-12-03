# Product and logical software design

The [product specification](../context/product-specification.md) defines the behavior, the [restaurant and menu](../context/restaurant-and-menu.md) supplies the values, and the [acceptance criteria](../context/acceptance.md) give observable checks. The diagrams show one design that supports those guarantees. Component and method names in the diagrams are reference points. A feature plan can combine or divide those responsibilities while preserving the acceptance criteria and the single-service deployment.

## Reading the diagrams

Start with the [product concepts](diagram-gallery.md#02-product-concepts) for the distinction between a cart, a submitted attempt and an accepted order. Read the [order lifecycle](diagram-gallery.md#03-order-lifecycle) for the meaning of each staff action and customer status.

Use the [checkout sequence](diagram-gallery.md#a3-checkout), [recovery sequence](diagram-gallery.md#a4-submission-recovery) and [staff transition sequence](diagram-gallery.md#b3-transition) when the order of decisions matters. The [class reading views](class-views.md) document one possible division of those responsibilities. The [gallery](diagram-gallery.md) renders the source diagrams.

## Models and rationale

| Model | Description and value |
|---|---|
| `01-context.mmd` | Customers, staff, ordering/staff/tracking modules and physical cooking/pickup/payment outside the product. Establishes the boundary so payment processing and delivery do not become accidental features. |
| `02-product-concepts.mmd` | Business vocabulary and relationships. Distinguishes editable cart choices from immutable accepted contents. Supporting conceptual model, not the detailed software design. |
| `03-order-lifecycle.mmd` | Legal progress, cancellation and terminal states. Gives staff and tracking one consistent lifecycle. |
| `04-product-rules.mmd` | Duplicate prevention, correction, stale information, private access and conflicting actions. Highlights guarantees shared across journeys. |
| `05-logical-architecture.mmd` | The browser connects to one Railway application service with one attached persistent volume. The boxes inside the service show how the reference design divides its work, including staff access checks and order persistence. |
| `06-detailed-design.mmd` | Maps the reference design’s classes, operations and relationships to the interaction sequences. Shows where that design enforces staff access, records an accepted order and handles competing changes. |
| `S1-setup.mmd` | Repeatable setup and staff provisioning without duplicate data, resets or discarded order history. |
| `S2-service-recovery.mmd` | Operator checks during a shift interruption and the fulfillment and checkout evidence needed to resume on intact storage. |
| `A1-menu.mmd` | Follows a dish from the operator’s availability change to a menu read or a checkout already in progress. Accepted tickets keep their contents. |
| `A2-cart.mmd` | CustomerView and Cart edits, corrections and recalculation. Keeps cart convenience separate from authoritative acceptance. |
| `A3-checkout.mmd` | Reviewed submission through controller, service, policy and stores. Validates current choices/hours and preserves exactly-one acceptance. |
| `A4-submission-recovery.mmd` | Recovery of a missing confirmation and safe resubmission through the same acceptance contract. Reads accepted, definitively rejected or unresolved attempt outcomes, returns a recorded correction after reload and prevents accidental second orders. |
| `A5-confirmation-link.mmd` | Known-acceptance retention before pending cleanup, purchased-cart clearing, link copying/saving and same-tab restoration through private tracking. Separates confirmation usability from order creation and from C1's saved-link lookup. |
| `B1-queue.mmd` | Shows what an employee sees on sign-in, when the queue loses contact with the service, and when access expires. An empty queue and a failed refresh have different meanings during a shift. |
| `B2-detail.mmd` | Staff read the item names, quantities and prices recorded at checkout. A later menu edit must leave the kitchen ticket and the amount owed at pickup intact. Returning to the queue preserves the chosen filter. |
| `B3-transition.mmd` | Explicit action/cancellation, authorization, current-state/lifecycle checks and indivisible status/history change. Explains how stale actions are rejected without silently repeating them. |
| `C1-private-summary.mmd` | One private read returns the associated order’s public snapshot and matching guidance. Invalid links and temporary failures lead to distinct outcomes. |
| `C2-tracking-refresh.mmd` | Shows which information survives a failed refresh, which response clears a stale warning, and why a late response cannot invite a second pickup. |
| `C3-instructions.mmd` | Maps the status in a public snapshot to the next step at the counter. Status and guidance change together. |

## Reading the detailed interactions

**Checkout and recovery (A3–A4).** If the restaurant accepts a checkout just before closing and the response is lost, the customer must still be able to recover that same ticket after closing. In the reference design, `CheckoutService` prepares corrections and `OrderStore.acceptOnce` makes one indivisible decision for the reviewed selection. A new acceptance checks current prices, availability and hours and records exactly one order with its accepted contents. A repeated attempt returns the existing acceptance before those new-order checks. Before reporting a definitive rejection, the service resolves any competing acceptance. During recovery, `readAttemptOutcome` retrieves the confirmation or the recorded correction. An absent or pending record leaves the outcome uncertain.

**Confirmation and tracking (A5, C1–C2).** A reload can happen as soon as the customer sees confirmation. The browser saves the confirmation and private link before clearing pending recovery data. Returning to the tab reads current progress through that link. If local saving fails, the customer can still copy the visible link. The browser storage mechanism and navigation are implementation choices.

**Staff changes (B2–B3).** An employee may open a cancellation while a coworker marks the ticket Ready. The first employee’s confirmation stays tied to the state they saw when choosing Cancel, even if the screen refreshes in the meantime. The reference sequence calls this observed state a `Revision` and shows the final check as `changeIfCurrent`. At the moment of the change, the app checks both the revision and the permitted transition, then records the new status, employee and time together. Staff can distinguish a missing ticket, a conflicting change, an invalid action and a successful update.

**Freshness (B1–B2, C2).** Staff and customers need to know when they last received current information. The diagrams use `UpdateCoordinator` for this responsibility. After a successful read, a failed refresh preserves the last successful check time and shows a warning. An initial failure shows that current information is unavailable. A delayed older response cannot reinstate pickup instructions after collection. If a staff write has an uncertain outcome, staff review current detail and history before choosing another action. The refresh transport and schedule are open implementation choices.

**Requests and access.** The server checks prices, order state and staff permissions because a browser can send stale values or bypass a visible control. In diagram 05, request handlers validate inputs and `AccessService` checks staff access on every protected read and write. Rejected requests leave orders and history intact. A private link grants read access to one order and its public summary omits staff identities. The product specification defines the responses for malformed inputs, unsupported body types and unknown filters.

**Runtime configuration (05, S1–S2).** The hosted app uses one Railway service and one attached volume. Configurable address, port, data location and HTTPS session settings support local runs and the hosted deployment. The reference design calls the source of hours and pickup details `RestaurantStore`. Configuration files or persisted records can supply those values, including a weekly schedule with no upcoming opening.
