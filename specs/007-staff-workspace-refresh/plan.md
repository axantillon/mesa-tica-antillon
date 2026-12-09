# Staff workspace interface refresh

Start after the guest order-status refresh is reviewed and merged. Use the existing [staff specification](../002-staff-fulfillment/spec.md), [staff plan](../002-staff-fulfillment/plan.md), and the shared controls established in the preceding passes. This pass owns staff sign-in, the queue, and ticket detail, including cancellation and recovery.

Give staff navigation suited to queue work. Use existing filter, ticket, and freshness state. Preserve authenticated access, version-bound actions, cancellation confirmation, and return to the previous filter and row. When a change is uncertain, keep the recorded state and the next safe action clear.

The test of the design is whether staff can distinguish similar meals and hand the correct one to the guest. Refer to [Uber Eats' merchant handoff guidance](https://merchants.ubereats.com/au/en/academy/delivery/) for the order-number convention.
