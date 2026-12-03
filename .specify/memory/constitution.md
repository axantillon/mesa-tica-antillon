<!--
Sync Impact Report
Version change: unversioned scaffold → 1.0.0-draft.1 (first proposal).
Added principles: I. Honor the reviewed order; II. Recover from the recorded outcome;
III. Limit access to the task; IV. Make the next action understandable.
Added sections: Shift continuity; Evidence for feature review; Governance.
Removed sections: none.
Deferred: record RATIFICATION_DATE upon adoption.
-->

# Mesa Tica Constitution

**Draft for review.** During a pickup shift, a guest needs to know what the restaurant
accepted, an employee needs to know which meal to hand over, and an operator needs to
know whether ordering and fulfillment can continue.

## Core Principles

### I. Honor the reviewed order

A customer MUST be able to review the items, quantities, total and payment-at-collection
terms before committing. Acceptance MUST use current prices, availability and
restaurant-local opening hours. A change that affects the reviewed basket requires an
explanation and a new deliberate submission. Each accepted attempt produces exactly one
ticket. Its number, accepted contents and prices remain stable through menu changes and
closing. Staff can finish that ticket after closing.

Each staff change MUST follow the order lifecycle and apply to the revision the employee
acted on. Record the employee and time for each accepted change. Collection records an
actual handoff. Cancellation requires a reason visible to the customer and deliberate
confirmation. Both outcomes are final.

**Review example.** Mark a dish sold out while one ticket is in preparation and another
customer has the dish in checkout. The kitchen can finish the accepted ticket at its
original price. The second customer sees which dish needs attention, keeps their
selection and incurs no order from that submission.

### II. Recover from the recorded outcome

A missing response leaves the outcome uncertain. While checkout is unresolved, the guest
MUST retain the reviewed basket read-only across reloads when browser data is available.
Checking creates no order. Retrying uses the same attempt. A recorded acceptance restores
the same ticket and private link with current progress. A definitive rejection restores
editing with the original correction and permanently closes that attempt. Preserve access
to confirmation before clearing the purchased basket.

When staff actions compete, only one change against the same revision can succeed. Show
the other employee the current state and explain the conflict. If a change's outcome is
unknown, consult current detail and history before inviting another deliberate action.
An automatic retry could record a decision the employee never made.

A failed refresh MUST identify any retained information as last known and preserve the
last successful check time. A first-load failure has neither a status nor a check time.
Only a successful current read can clear the warning. A delayed reply cannot restore old
instructions or actions.

**Review examples.** Lose a checkout confirmation and retry after closing. Staff still
see one ticket. Deliver an older Ready update after Collected. The customer still sees
the handoff recorded, with no invitation to collect again.

### III. Limit access to the task

Guests MUST be able to order without an account or personal contact details. A pickup
number identifies a meal at the counter. Online tracking requires its unguessable private
link and grants read access only to that order's customer information. Explain who can
use a saved link. Only authenticated, provisioned employees may inspect the staff queue
and history or change fulfillment. Changing menu availability requires operator access.
Enforce these boundaries on every protected read and change, including direct requests.

**Review example.** Open a saved link in a signed-out browser. Its holder can follow one
order through collection. A number alone reveals no order, the link exposes no employee
identity, and a staff change attempted with that link leaves the ticket untouched. An
expired staff session must require sign-in before showing protected detail again.

### IV. Make the next action understandable

The current state and its practical consequence MUST be understandable on a customer's
phone and on an employee's tablet or desktop. Present status and guidance from the same
order state. Name the action, identify what needs correction and preserve useful input.
Keyboard and screen-reader users must be able to complete the same journeys. Controls
need meaningful labels, visible focus, usable targets and readable contrast. Status and
errors need words and accessible announcements. Text must reflow when enlarged. Live
updates must preserve focus and in-progress input.

**Review example.** Using only the keyboard and a screen reader, find a Ready ticket by
its number, verify the accepted items, then open and dismiss cancellation confirmation.
Focus returns predictably, the typed reason remains and the ticket is still Ready.
After handoff, recording collection must also make the end of pickup clear on the phone.

## Shift continuity

The hosted product MUST operate in one Railway service with its durable data on one
attached volume. Setup is deliberate and safe to repeat. Restarting or redeploying with
that same intact volume must preserve accepted tickets, checkout outcomes, private links,
staff history and availability changes. If an established installation loses access to
its expected data, keep ordering unavailable and identify the storage problem. An empty
queue would mislead the kitchen into abandoning accepted work.

An operator must be able to distinguish scheduled closure, outage and resumed service.
To verify resumption during opening hours, reconcile a pre-interruption ticket and its
history, advance it, observe the change through its original link, and place a distinct
new order that appears once in the queue. Identify any step still unconfirmed. Record
the environment and whether the interruption was a restart or a redeploy. A documented
manual check is sufficient.

## Evidence for feature review

For each affected journey, specify who acts, what they know when they act, and which
visible or durable result distinguishes success from failure. Resolve ambiguity when
two interpretations could change a charge at collection, a ticket, access or someone's
next action. Check the relevant interruption, access or competing-action case when it
could change that result. Report what was exercised and what still needs evidence.

The examples above illustrate checks. The product specification defines feature behavior,
the experience guide explains what people need to understand, and the acceptance criteria
supply the scenarios. The product concepts and lifecycle diagrams clarify identity and
permitted transitions. Implementations may vary in storage format, update mechanism and
interface layout when they preserve these outcomes and the hosting boundary.

Distinguish required behavior from proposed benchmarks. For example, one ticket per
accepted attempt is required every time. Lunch-rush volumes are workload assumptions,
and five minutes for a controlled restart is a planning target. Report measured timings
with their conditions. Claims about hosted operation or human usability require evidence
from that environment or those users.

## Governance

This draft takes effect upon project approval. Once adopted, feature specifications,
plans and change reviews must identify the applicable principles and the evidence by
which reviewers can assess them. To amend a principle, document the shift consequence,
affected workflows and acceptance criteria, and how existing accepted work will be
preserved. Record project approval, the amendment date and the new version. Use a major
version for incompatible changes or removals, a minor version for new or materially
expanded guidance, and a patch for clarifications that preserve the obligation.

**Version** 1.0.0-draft.1 | **Ratified** TODO(RATIFICATION_DATE): pending review | **Last amended** 2026-12-02
