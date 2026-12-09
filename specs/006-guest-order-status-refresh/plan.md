# Guest order status interface refresh

Start after the guest ordering refresh is reviewed and merged. Use its shared controls and styles for confirmation, pending checkout, and private tracking. Read the existing [ordering specification](../001-guest-pickup-ordering/spec.md), [tracking specification](../003-private-tracking/spec.md), and [tracking plan](../003-private-tracking/plan.md).

Reuse the current checkout recovery and tracking state. The interface must distinguish the committed meal from its current pickup status, an uncertain attempt from an accepted order, and the last known status from a current check. The pickup number, tracking credential, accepted total, and order lifecycle retain their existing meanings. A pending result stays distinct from rejection. Status changes in the open tracking view must remain readable without moving focus or announcing unchanged information on every poll.

Reuse the shared Button and status feedback. Evaluate the shared Field pattern for the manual-copy input, preserving focus and selection. Keep the important confirmation and order state available on the screen. Check names and announcements in the rendered interface as well as running lint and type checks.

Use [Uber Eats' pickup guidance](https://help.uber.com/en/ubereats/restaurants/article/pick-up-faq%25E2%2580%2599s?nodeId=dc146b67-82d2-42f1-8dbf-076ccc0e9a62) as a reference for connecting an order number and a confirmed Ready status to the handoff. Keep Mesa Tica's pay-at-pickup model and ground any time or status claim in data the app actually has.
