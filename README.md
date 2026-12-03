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
3. Use the [traceability table](design/traceability.md) to find the acceptance IDs and sequence
   diagram for a story. For an interrupted shift, see the [operator’s restart check](context/acceptance.md#interrupted-pickup-shift).
   The [diagram gallery](design/diagram-gallery.md) shows the interactions, and the
   [design guide](design/README.md) explains the responsibilities behind them.

Feature specifications and plans belong under `specs/`. The repository uses GitHub Spec Kit
1.4.6 with its Codex integration and Bash scripts.
