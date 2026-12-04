# Mesa Tica

Mesa Tica is a pickup-ordering app for a fictional restaurant. Guests order and pay at collection,
staff manage fulfillment, and customers follow their orders through private tracking links.

## Local review

The [operations quickstart](specs/004-restaurant-operations/quickstart.md#1-open-the-restaurant) describes the planned setup from a fresh checkout. Once the app is implemented, first local setup will generate two employee accounts. From the project root, run `cat .local/staff-accounts.txt` to see both sign-ins and open `http://127.0.0.1:3000/staff` to use either one.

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
