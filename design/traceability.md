# Design and acceptance traceability

The [product concepts](diagram-gallery.md#02-product-concepts) describe what each workflow reads or changes. The [order lifecycle](diagram-gallery.md#03-order-lifecycle) defines the legal transitions. Each story below links to the design view and the [acceptance checks](../context/acceptance.md) that make its outcome observable.

| Story | Product capability | Design view | Acceptance IDs |
|---|---|---|---|
| A1 | Menu/opening | [A1-menu.mmd](diagram-gallery.md#a1-menu) | A1, A1-AVAILABILITY |
| A2 | Cart review | [A2-cart.mmd](diagram-gallery.md#a2-cart) | A2, A4-PENDING |
| A3 | Reviewed acceptance | [A3-checkout.mmd](diagram-gallery.md#a3-checkout) | A3, A3-REVIEW, A1-AVAILABILITY |
| A4 | Uncertain submission recovery | [A4-submission-recovery.mmd](diagram-gallery.md#a4-submission-recovery) | A4, A4-PENDING |
| A5 | Confirmation, saved link and same-tab restoration | [A5-confirmation-link.mmd](diagram-gallery.md#a5-confirmation-link); [C1-private-summary.mmd](diagram-gallery.md#c1-private-summary); [C2-tracking-refresh.mmd](diagram-gallery.md#c2-tracking-refresh) | A5, A4-PENDING, C1, C2 |
| B1 | Access and queue | [B1-queue.mmd](diagram-gallery.md#b1-queue) | B1, B1-STALE, B-PICKUP, ACCESS |
| B2 | Accepted detail | [B2-detail.mmd](diagram-gallery.md#b2-detail) | B2, A1-AVAILABILITY, B-PICKUP, ACCESS |
| B3 | Progress and conflict | [B3-transition.mmd](diagram-gallery.md#b3-transition) | B3, B3-CONFLICT, B3-RECOVERY, B-PICKUP, ACCESS |
| C1 | Private access | [C1-private-summary.mmd](diagram-gallery.md#c1-private-summary) | C1, ACCESS |
| C2 | Current status | [C2-tracking-refresh.mmd](diagram-gallery.md#c2-tracking-refresh) | C2 |
| C3 | Collection guidance | [C3-instructions.mmd](diagram-gallery.md#c3-instructions) | C3 |

SETUP covers provisioning through [S1 · Setup](diagram-gallery.md#s1-setup). RUN covers runtime configuration and the [interrupted-shift check](../context/acceptance.md#interrupted-pickup-shift). [S2 · Service recovery](diagram-gallery.md#s2-service-recovery) follows the operator through reconciliation of an existing ticket and verification of new checkout.

REQUEST covers representation/value validation at the existing request controllers and page handlers; the request-boundary annotation in the architecture marks this shared responsibility. EXPERIENCE applies across journeys. A5 also exercises offline return and unavailable browser storage; B3-CONFLICT exercises same-order draft restoration after reauthentication. Context, concepts, lifecycle and shared-rule diagrams support all stories. The [proposed quality benchmarks](../context/acceptance.md#proposed-quality-benchmarks) list measurement conditions for the three workflows.
