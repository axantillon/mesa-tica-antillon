# Specification Quality Checklist: Guest pickup ordering

**Purpose** Review the completeness, clarity and testability of A1–A5.  
**Created** 2026-12-02  
**Feature** [Guest pickup ordering](../spec.md)

## Content Quality

- [x] The specification states guest-visible behavior without prescribing implementation.
- [x] Each story identifies the guest's decision and its value during pickup ordering.
- [x] The stories use menu examples, recognizable actions and plain-language outcomes.
- [x] The specification includes prioritized scenarios, edge cases, requirements, entities, measurable outcomes and assumptions.

## Requirement Completeness

- [x] No clarification markers remain. The scope and local closing rule are explicit.
- [x] The requirements distinguish reading an outcome, retrying one reviewed attempt and intentionally placing a new order.
- [x] Success criteria identify observable totals, order counts, continuity, decisions or timings.
- [x] The criteria can be evaluated through the guest journey, ticket counts and direct observation.
- [x] Acceptance scenarios cover A1, A1-AVAILABILITY (guest effects), A2, A3, A3-REVIEW, A4, A4-PENDING, A5 and the guest portion of EXPERIENCE.
- [x] Edge cases cover a lost confirmation across closing, concurrent retries, a final rejection, an absent or unavailable outcome, a changed menu, an empty schedule, stale status, failed copy and unavailable local saving.
- [x] Scope ends at confirmation and retaining the private link. Operator controls and later preparation tracking have explicit owners outside A1–A5.
- [x] The specification identifies dependencies on local schedule, current menu, recorded outcomes, available browser data and the private status read.

## Feature Readiness

- [x] FR-01 through FR-11 each identify the scenarios that would demonstrate the required behavior.
- [x] The scenarios follow the guest from choosing a meal to keeping its confirmation, including corrections and interrupted checkout.
- [x] The measurable outcomes cover the stated feature goals. Proposed timing and usability targets include measurement conditions and await observation.
- [x] Acceptance depends on what the guest can learn and do and what the restaurant has accepted. The choice of implementation remains open.

## Notes

The closing-time review compared all three recorded outcomes against both recovery actions in Story 3. Checking is read-only. A safe retry of a known acceptance returns the original ticket even after closing. A recorded rejection restores editing with its original correction. An inconclusive result preserves the pending basket. The apparent tension with closed checkout is resolved in the specification's source reconciliation.

The accessibility review checked for an observable guest decision and a reachable next action on each branch, including waiting and checking again. Participant observations, rendered accessibility checks and performance measurements remain for product verification.
