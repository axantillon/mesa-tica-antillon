# Mesa Tica Constitution

**Draft for review.** During a pickup shift, a guest needs to know what the restaurant
accepted, an employee needs to know which meal to hand over, and an operator needs to
know whether ordering and fulfillment can continue.

## Core Principles

### I. Honor accepted work

When Mesa Tica confirms an order or a staff action, it MUST preserve what the person
reviewed and what the restaurant accepted. Each accepted checkout attempt MUST produce
exactly one kitchen ticket, including when retries arrive together. If the terms or
order state change in a way that affects the decision, show the change and ask the
person to decide again. Later changes may advance the ticket while preserving its
accepted contents and the record of who changed it and when.

### II. Recover from the recorded outcome

When a response is lost, Mesa Tica MUST tell the person what remains uncertain and give
them a safe way to check what happened. Checking leaves the order untouched. A checkout
retry uses the original attempt.

When two employees submit valid competing changes based on the same ticket revision,
exactly one takes effect. Reject the stale change and explain the conflict. If an
employee loses the response to a change, never resend that change automatically.
After a conflict or a lost response, the employee must see the current ticket and
its history before choosing another action.

If current information is unavailable, identify any previous result as last known and
show when it was checked. Keep that warning until a current read succeeds. A delayed
response must never turn an older status into a fresh instruction.

### III. Limit access to the task

Mesa Tica MUST collect only the information needed for the task and check permission
on every protected read or change. A guest can order without an account or contact
details. The staff queue, employee history and fulfillment actions require a valid
session for a provisioned employee. Changing dish availability requires operator access.

A pickup number identifies a meal at the counter and grants no online access. Explain
that anyone holding the unguessable private link can read that one order’s customer-facing
details. Employee identities and fulfillment controls remain restricted to staff.

### IV. Make the next action understandable

People with the same role viewing the same order state MUST be able to determine
independently what happened and what to do next, including when the right action is to
wait. The status, available actions and guidance must convey the same meaning on a
phone, on a staff tablet or desktop, and through a screen reader.

People must be able to complete each supported journey using a keyboard or screen reader.
Give controls meaningful names, visible focus and usable targets. Use readable contrast
and text that reflows when enlarged. Announce status changes and errors accessibly,
explain how to correct a problem, and preserve focus and useful input during live updates.

## Evidence for feature review

For each consequential feature decision, identify who is affected, what they need to
understand or do, and what observable outcome would show the feature supports them.
Check a failure or competing action when it could change that outcome. Record what
was observed, under what conditions, and what remains unverified.

Label assumptions and proposed targets explicitly. A claim about user understanding
requires observing people interpret or use the interface. A claim about hosted behavior
requires exercising the feature in the hosted environment.

## Governance

The project maintainer adopts this constitution by recording the version and
ratification date. For each feature, the specification states the observable outcome
required by the applicable principles. The plan’s Constitution Check explains how the
design preserves that outcome. The change review points to the evidence and identifies
any checks still open.

When a feature conflicts with a principle, revise the feature or propose an amendment.
An amendment explains who would experience a different outcome and why, identifies
the affected workflows and acceptance checks, and accounts for orders already accepted
when relevant. The maintainer records approval, the amendment date and the new version.
Use a major version for incompatible changes or removals, a minor version for new or
materially expanded guidance, and a patch for clarifications that preserve the obligation.

**Version** 1.0.0-draft.8 | **Ratified** TODO(RATIFICATION_DATE): pending review | **Last amended** 2026-12-02
