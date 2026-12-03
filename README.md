# Mesa Tica

Mesa Tica is a pickup-ordering app for a fictional restaurant. Guests order and pay at collection,
staff manage fulfillment, and customers follow their orders through private tracking links.

## Product and design

1. Start with the [user stories](context/user-stories.md) for the scope of each workflow.
   The [product specification](context/product-specification.md) defines the behavior, and the
   [acceptance criteria](context/acceptance.md) describe the required outcomes and [proposed quality benchmarks](context/acceptance.md#proposed-quality-benchmarks).
2. The [restaurant and menu](context/restaurant-and-menu.md) supplies hours, prices, and pickup
   information. The [audience profiles](context/audience.md) and [experience guide](context/experience.md)
   describe who uses the app and what each screen needs to communicate.
3. Read the [product concepts](design/diagram-gallery.md#02-product-concepts) and [order lifecycle](design/diagram-gallery.md#03-order-lifecycle) first. They define what a cart, submitted attempt and accepted ticket mean, who can act on them and when handoff is complete.
4. Use the [traceability table](design/traceability.md) to find the relevant checks and diagrams for a feature. Checkout recovery and competing staff actions have detailed sequences because the order of decisions affects the outcome. The [design guide](design/README.md) explains those choices and links to the reference class model.

Feature specifications and plans belong under `specs/`. The repository uses GitHub Spec Kit
1.4.6 with its Codex integration and Bash scripts.
