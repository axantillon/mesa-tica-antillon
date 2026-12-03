# Design and acceptance traceability

All eleven user stories have a detailed interaction sequence. Every named responsibility below is defined in `diagrams/06-detailed-design.mmd`; runtime boundaries are in `diagrams/05-logical-architecture.mmd`.

| Story | Product capability | Rendered sequence | Logical responsibilities | Acceptance IDs |
|---|---|---|---|---|
| A1 | Menu/opening | [A1-menu.mmd](diagram-gallery.md#a1-menu) | CustomerView, MenuController, MenuService, OpeningPolicy, MenuStore, RestaurantStore | A1, A1-AVAILABILITY |
| A2 | Cart review | [A2-cart.mmd](diagram-gallery.md#a2-cart) | CustomerView, Cart, CartItem | A2, A4-PENDING |
| A3 | Reviewed acceptance | [A3-checkout.mmd](diagram-gallery.md#a3-checkout) | CustomerView, Cart, OrderController, CheckoutService, OpeningPolicy, OrderStore, MenuStore, RestaurantStore, SubmissionIdentity, Order, OrderedItem, Confirmation | A3, A3-REVIEW, A1-AVAILABILITY |
| A4 | Uncertain submission recovery | [A4-submission-recovery.mmd](diagram-gallery.md#a4-submission-recovery) | CustomerView, Cart, OrderController, CheckoutService, OrderStore (readAttemptOutcome), SubmissionIdentity, Order, Confirmation | A4, A4-PENDING |
| A5 | Confirmation, saved link and same-tab restoration | [A5-confirmation-link.mmd](diagram-gallery.md#a5-confirmation-link); [C1-private-summary.mmd](diagram-gallery.md#c1-private-summary); [C2-tracking-refresh.mmd](diagram-gallery.md#c2-tracking-refresh) | CustomerView, Confirmation, Cart, TrackingView, TrackingController, TrackingService | A5, A4-PENDING, C1, C2 |
| B1 | Access and queue | [B1-queue.mmd](diagram-gallery.md#b1-queue) | StaffView, AuthController, AccessService, IdentityStore, UpdateCoordinator, StaffOrderController, OrderService, OrderStore | B1, B1-STALE, B-PICKUP, ACCESS |
| B2 | Accepted detail | [B2-detail.mmd](diagram-gallery.md#b2-detail) | StaffView, UpdateCoordinator, StaffOrderController, AccessService, OrderService, OrderLifecycle, OrderStore, Order, OrderedItem, StatusChange | B2, A1-AVAILABILITY, B-PICKUP, ACCESS |
| B3 | Progress and conflict | [B3-transition.mmd](diagram-gallery.md#b3-transition) | StaffView, StaffOrderController, AccessService, OrderService, OrderLifecycle, OrderStore, Order, StatusChange, Employee | B3, B3-CONFLICT, B3-RECOVERY, B-PICKUP, ACCESS |
| C1 | Private access | [C1-private-summary.mmd](diagram-gallery.md#c1-private-summary) | TrackingView, TrackingController, TrackingService, OrderStore | C1, ACCESS |
| C2 | Current status | [C2-tracking-refresh.mmd](diagram-gallery.md#c2-tracking-refresh) | TrackingView, UpdateCoordinator, TrackingController, TrackingService, OrderStore | C2 |
| C3 | Collection guidance | [C3-instructions.mmd](diagram-gallery.md#c3-instructions) | TrackingView, TrackingController, TrackingService, OrderStore, RestaurantStore | C3 |

SETUP covers provisioning through [S1 · Setup](diagram-gallery.md#s1-setup). RUN covers runtime configuration and the [interrupted-shift check](../context/acceptance.md#interrupted-pickup-shift). [S2 · Service recovery](diagram-gallery.md#s2-service-recovery) follows the operator through reconciliation of an existing ticket and verification of new checkout.

REQUEST covers representation/value validation at the existing request controllers and page handlers; the request-boundary annotation in the architecture marks this shared responsibility. EXPERIENCE applies across journeys. A5 also exercises offline return and unavailable browser storage; B3-CONFLICT exercises same-order draft restoration after reauthentication. Context, concepts, lifecycle and shared-rule diagrams support all stories. The [proposed quality benchmarks](../context/acceptance.md#proposed-quality-benchmarks) list measurement conditions for the three workflows.
