<!--
Sync Impact Report
Version change: 1.0.0-draft.2 → 1.0.0-draft.3.
Revised principle II: distinguish an uncertain outcome from a confirmed one and
give the person a safe next action. Detailed recovery flows remain in A4, B3 and C2.
Deferred: record RATIFICATION_DATE upon adoption.
-->

# Mesa Tica Constitution

**Draft for review.** During a pickup shift, a guest needs to know what the restaurant
accepted, an employee needs to know which meal to hand over, and an operator needs to
know whether ordering and fulfillment can continue.

## Core Principles

### I. Honor accepted work

When Mesa Tica confirms an order or a staff action, it MUST preserve what the person
reviewed and what the restaurant accepted. If the terms or order state have changed
in a way that affects the decision, show the change and ask the person to decide again.
Later changes may advance the ticket while preserving its accepted contents and history.

**Review example.** A customer orders two casados at ₡4,500 each. The menu price rises
before an employee marks the ticket Ready. The kitchen ticket and customer summary still
show two casados totaling ₡9,000. Staff history shows who marked it Ready and when.

### II. Recover from the recorded outcome

When a response is lost, Mesa Tica MUST tell the person what remains uncertain and give
them a safe way to check what happened. Checking leaves the order untouched. A checkout
retry uses the original attempt. Before an employee acts again, show the current ticket
and its history so they can decide whether another change is needed.

If current information is unavailable, identify any previous result as last known and
show when it was checked. Keep that warning until a current read succeeds. A delayed
response must never turn an older status into a fresh instruction.

**Review example.** An employee marks a meal Collected and the response is lost. On
reopening the ticket, the employee can see whether the handoff was recorded. If it was,
a late Ready response must never tell the customer to pick up the meal again.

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

**Version** 1.0.0-draft.3 | **Ratified** TODO(RATIFICATION_DATE): pending review | **Last amended** 2026-12-02
