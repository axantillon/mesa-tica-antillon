# Design decisions for private tracking

## Which record answers the guest?

Use ordering’s accepted ticket and lines, and fulfillment’s committed status on that ticket. Resolve the bearer, read the ticket, lines and public restaurant settings in one short SQLite read transaction in the configured restaurant database. Sample the server check time as the snapshot is acquired. Build guidance from the status in that read. With a concurrent handoff, the reader can get either complete state. Joining today’s menu would change what Helen appears to have bought. Serializing staff detail and hiding fields in React would deliver employee information to a guest browser. An explicit guest projection serves confirmation and tracking. [Ordering contract](../001-guest-pickup-ordering/contracts/ordering.md) · [Fulfillment contract](../002-staff-fulfillment/contracts/fulfillment.md) · [SQLite isolation](https://www.sqlite.org/isolation.html)

## How does the second phone gain access?

Use the original fragment link. A browser requests the public shell and reads the fragment locally, then sends the token in the authorization header on the fixed route. Ordering already issues 32 random bytes per order. A number lookup would turn a counter identifier into an online credential. A session tied to the ordering phone would defeat sharing. The tracking page needs no account or persistent client storage. Confirmation retains its existing local receipt for the owning order. [Ordering data model](../001-guest-pickup-ordering/data-model.md) · [URI fragments](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Fragment)

## What keeps an open page current?

Poll immediately and again two seconds after each attempt settles. This uses the read already needed for initial load, reconnection and recovery. Twenty foreground pages produce roughly ten tracking reads per second when replies are fast. The two-second delay leaves room inside the proposed five-second target for the read and render. Real response times, contention with checkout and staff writes, and browser timer throttling require measurement. A manual refresh would leave an unattended page behind. Server-sent events or WebSockets would add connection management and still need a current read on reconnect. Begin with polling on the shared local/Railway stack.

Use one scheduled request at a time with a four-second deadline. Resume and reconnection can supersede a slow request immediately. Correlate *every* completion to the open link and latest active attempt. Aborting alone cannot recall a completion already queued. A timestamp comparison alone cannot establish which link owns a failure or whether a superseded read may clear a warning. Carry request ownership locally, without exposing a staff revision or storing tracking sessions. [Refresh cases](spec.md) · [Staff refresh design](../002-staff-fulfillment/plan.md)

## What makes the instructions trustworthy?

Render one accepted snapshot and its freshness qualification together. Keep a stable reading order and announce meaningful changes from the same accepted transition. A check time that ticks on unchanged success is useful on inspection but would interrupt reading if spoken on every poll. At stale Ready, describe what was true at the check and say explicitly that present readiness is unknown. Reading a dimmed Ready card or hearing an isolated “connection lost” would leave its imperative ambiguous. Observe both recovery to Ready and recovery past Ready with people. [Guest experience](../../context/experience.md) · [W3C guidance on status messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)
