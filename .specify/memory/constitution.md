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
person to decide again.
Later changes may advance the ticket while preserving its accepted contents and the
record of who changed it and when.

### II. Recover from the recorded outcome

When a response is lost, Mesa Tica MUST tell the person what remains uncertain and give
them a safe way to check what happened. Checking leaves the order untouched. A checkout
retry uses the original attempt. When two employees submit valid competing changes
based on the same ticket revision, exactly one takes effect. Reject the stale change
and explain the conflict. After a conflict or a lost response, show the current ticket
and its history before another deliberate action.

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

This draft takes effect upon project approval. Once adopted, feature specifications,
plans and change reviews must identify the applicable principles and the evidence by
which reviewers can assess them. To amend a principle, document the shift consequence,
affected workflows and acceptance criteria, and how existing accepted work will be
preserved. Record project approval, the amendment date and the new version. Use a major
version for incompatible changes or removals, a minor version for new or materially
expanded guidance, and a patch for clarifications that preserve the obligation.

**Version** 1.0.0-draft.7 | **Ratified** TODO(RATIFICATION_DATE): pending review | **Last amended** 2026-12-02
