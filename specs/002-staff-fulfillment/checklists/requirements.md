# Specification Quality Checklist: Staff fulfillment

**Purpose** Review the B1–B3 requirements before planning.  
**Created** 2026-12-03 · **Feature** [Staff fulfillment](../spec.md)

## Content Quality

- [x] The spec describes employee and guest outcomes without prescribing an implementation. FR-11 retains the externally observable responses required by REQUEST.
- [x] Each story addresses a shift decision an employee must make.
- [x] The stories use restaurant language and can be reviewed by an employee.
- [x] The scenarios, functional requirements, entities, success criteria and assumptions are complete.

## Requirement Completeness

- [x] No unresolved clarification markers remain.
- [x] The lifecycle table, acceptance scenarios and recovery rules distinguish permitted choices from rejected or uncertain changes.
- [x] Each success criterion identifies an observation, count or timing that can be checked.
- [x] The success criteria can be assessed from observable behavior and records.
- [x] Each primary journey has starting conditions, an employee action and an expected result.
- [x] Edge cases cover a menu change, similar Ready tickets, closing time, delayed updates, access loss and an interrupted shift.
- [x] Scope begins with provisioned employee access and ends with a recorded fulfillment outcome. The spec identifies the guest-visible result and the staff-only record.
- [x] Operational dependencies, same-tab draft conditions, workload assumptions and proposed timing targets are explicit.

## Feature Readiness

- [x] Each functional requirement has an observable acceptance check, mapped below.
- [x] The stories cover queue selection, preparation, handoff, cancellation and coworker coordination.
- [x] The success criteria define how reviewers can verify the required outcomes, including unaided ticket identification and deliberate conflict recovery.
- [x] The spec leaves interface design, storage, identity mechanisms and update delivery to planning.

## Notes

| Source checks | Where to review the expected result |
| --- | --- |
| B1, B1-STALE | Story 1 and Edge Cases. FR-02–04 cover access, filters, ordering, confirmed emptiness and refresh recovery. SC-05–06 cover interpretation and proposed timings. |
| B2, A1-AVAILABILITY, B-PICKUP | Story 2 and FR-03, FR-05–06. SC-01 records help or wrong selections separately from the final state of both tickets. |
| B3 | Story 3 scenarios 1–2, lifecycle table, FR-06–08 and SC-02. Inspect both the internal history and the guest’s private view. |
| B3-CONFLICT | Story 3 scenarios 3–4 and 6, FR-07, FR-09 and SC-03. An open cancellation cannot inherit a coworker’s newer Ready state. |
| B3-RECOVERY | Story 3 scenario 5, FR-08, FR-10 and SC-03. The same Ready status can have different authors. Staff can identify whose change took effect, and checking leaves the ticket untouched. |
| ACCESS, REQUEST | FR-01–02, FR-11 and SC-04. Check that a late refresh after expiry cannot redisplay protected details, and that an unknown filter gives an error while a valid empty filter shows zero matches. Rejected requests leave tickets and history untouched. |
| EXPERIENCE | FR-12 and SC-01, SC-05. Observe keyboard and screen-reader use during handoff, confirmation, automatic updates and recovery. |

These checks describe the evidence to collect from the implemented feature. The lifecycle check assumes an authorized, current action with its prerequisites met. The conflict check uses competing changes from one revision. Ticket correctness applies at every workload; the queue timings are proposed targets. Timing, rendered accessibility and unaided employee handoff still need observation.
