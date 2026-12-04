# Design decisions

## Identify the restaurant independently of its storage

**Decision.** Deliberate first setup generates a unique installation ID and records it with the restaurant in SQLite. The operator pins that ID in runtime configuration outside the data location. Ordinary startup opens an existing database, checks the ID, supported schema and restaurant configuration, and serves unavailable responses when those checks fail. Repeating setup with the expected ID verifies the existing installation and preserves it. Order count plays no part in validation.

**Rationale.** The name Mesa Tica and the supplied menu are common to every demo installation. FR-02 and FR-08 require startup to distinguish a healthy zero-order restaurant from an empty mount or a different initialized demo. An independent ID also lets the operator reattach the original data without adopting another installation. Use the Node SQLite connection with a file URI in `mode=rw` for ordinary writes and `mode=ro` for inspection. Only explicit bootstrap opens a create-capable connection. Pin the Node version and verify these modes against that runtime. [Ordering data model](../001-guest-pickup-ordering/data-model.md) · [Node 24 SQLite source](https://github.com/nodejs/node/blob/v24.x/src/node_sqlite.cc) · [SQLite open modes](https://sqlite.org/c3ref/open.html)

**Alternatives considered.** Automatic seeding could show a plausible empty shift during storage loss. A marker on the same volume cannot independently identify the expected installation. Checking order counts would reject the first shift before its first sale.

## Provision two staff accounts at first setup

**Decision.** Use the existing staff account model, with distinct Luis and Elena identities and equal fulfillment permissions. First setup consumes two independently generated passwords from private provisioning input and stores salted verifiers in the seed transaction. Ordinary startup and repeated setup need no bootstrap passwords. The local reviewer generates and retains both in an owner-only file before setup. The Railway operator provides them temporarily from a trusted shell on the deployed service.

**Rationale.** FR-01 and FR-02 require reproducible provisioning without a hosted account or tracked passwords, and continued access to the same identities and verifiers after repeat setup. The shared fulfillment session and attributed history make the two identities observable. [Staff session contract](../002-staff-fulfillment/contracts/fulfillment.md#session-and-request-boundary)

**Alternatives considered.** Default shared credentials would prevent attribution and could reach the hosted service. An external identity provider adds an account dependency to local setup.

## Record what the kitchen can promise

**Decision.** Give the operator an explicit setter by stable dish ID in the trusted OS or hosting shell. Update one flag under the same SQLite write reservation used for checkout decisions. Keep menu reads current and let ordering look up any committed decision before consulting current terms.

**Rationale.** FR-03 needs an unambiguous, repeatable setting and acknowledgement. FR-04 needs a single decision boundary even if a change races with checkout. The checkout that obtains the write lock first sees the corresponding committed setting. An already decided attempt keeps its outcome and an accepted ticket carries its own meal snapshot. [Ordering decision boundary](../001-guest-pickup-ordering/data-model.md#decision-boundary) · [SQLite transactions](https://sqlite.org/lang_transaction.html) · [Next.js route handlers](https://nextjs.org/docs/app/getting-started/route-handlers)

**Alternatives considered.** A toggle reverses its previous effect on retry. A web admin surface adds a permission system beyond the requested command.

## Verify recovery through existing guest and staff paths

**Decision.** Use a read-only operator storage diagnostic and a walkthrough of menu, pending checkout, staff detail, tracking and a fresh All queue. The shift check records progress ticket by ticket. It requires a second deliberate checkout and a queue request initiated after that guest sees the receipt.

**Rationale.** FR-06 and FR-07 distinguish a recorded result from disconnected or stale information. SC-03 needs an observation that can prove absence at a specific successful queue read. A failed read cannot make that claim. Existing interfaces supply the evidence without another order store or status endpoint. [Ordering contract](../001-guest-pickup-ordering/contracts/ordering.md) · [Fulfillment contract](../002-staff-fulfillment/contracts/fulfillment.md) · [Tracking contract](../003-private-tracking/contracts/tracking.md)

**Alternatives considered.** A public health probe can show that a service answers. It cannot establish accepted terms, a current guest link or a kitchen ticket. An automatic recovery checkout could add orders with no deliberate guest submission.

## Run one service against the attached volume

**Decision.** Run the same Node service in both environments. On Railway bind to `0.0.0.0` and its assigned `PORT`, use its public HTTPS origin and keep SQLite and its journals under the attached `/data` mount. Keep the HTTP listener available during intentional first setup and storage failure so users get unavailable feedback and the operator can reach the running container. Bootstrap there once via Railway SSH, then pin the ID in service configuration. Use the dashboard's distinct Restart and Redeploy actions with the same volume.

**Rationale.** FR-05 and FR-09 require working local HTTP and hosted HTTPS on one service and one volume. The attached volume is available at runtime. Railway's Restart restarts the process in the existing deployment container. Redeploy starts the selected deployment again. Volume attachment limits deployment overlap, so redeploy can interrupt traffic. SC-05 and SC-06 need separate evidence and elapsed times from that environment. [Railway volumes](https://docs.railway.com/volumes) · [Volume limits and rollout behavior](https://docs.railway.com/volumes/reference#caveats) · [Public HTTPS](https://docs.railway.com/networking/public-networking) · [Railway SSH](https://docs.railway.com/cli/ssh) · [Deployment actions](https://docs.railway.com/deployments/reference)

**Alternatives considered.** Writing to the build or pre-deploy filesystem would miss the attached volume. A storage-gated deployment health check would require a separate bootstrap path before the container can receive traffic. The app reports storage failure through its normal user-facing paths and operator diagnostic.
