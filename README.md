# Mesa Tica

Mesa Tica is a pickup-ordering app for a fictional restaurant. Guests order and pay at collection,
staff manage fulfillment, and customers follow their orders through private tracking links.

## Starting materials

Project 1 defined three workflows: customer ordering, staff fulfillment, and customer tracking.
Project 2 refined their requirements and modeled how they could work. Project 3 starts from
those shared [Project 2 materials](https://github.com/axantillon/mesa-tica/commit/e18f506f98a21f121ec02ab72001793073e48f1d)
and rebuilds the app using [GitHub Spec Kit 1.4.6](https://github.com/github/spec-kit/releases/tag/v1.4.6)
with its Codex integration and Bash scripts.

1. Start with the [eleven user stories](context/user-stories.md) for the scope of each workflow.
   The [product specification](context/product-specification.md) defines the behavior, and the
   [acceptance criteria](context/acceptance.md) describe observable outcomes and quality targets.
2. Use the [traceability table](design/traceability.md) to find the acceptance IDs and sequence
   diagram for a story. The [diagram gallery](design/diagram-gallery.md) and
   [design guide](design/README.md) explain the inherited design.
3. Project 3 feature specifications and plans will live under `specs/`. Each plan can choose
   its component structure and explain how it preserves the required behavior.
