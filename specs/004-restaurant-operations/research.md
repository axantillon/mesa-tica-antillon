# Design decisions

## Open the configured database safely

**Decision.** Only deliberate first setup can create the database. Ordinary startup opens the configured existing file, checks schema compatibility and required restaurant settings, and reports unavailable if it cannot use the data. Repeated setup verifies existing data without reseeding. Verify the no-create opening mode on the selected Node runtime. [SQLite open modes](https://sqlite.org/c3ref/open.html)

**Rationale.** Mesa Tica has one restaurant and one pickup counter. A healthy queue can have zero orders. After an interruption the original ticket, its attributed history and its private link provide evidence of continuity. An independently registered database identifier would add a setup step to detect a swap between fully initialized databases, beyond FR-08’s missing and empty storage cases.

## Provision two staff accounts at first setup

**Decision.** Use the existing staff account model, with distinct Luis and Elena identities and equal fulfillment permissions. First setup consumes two independently generated passwords from private provisioning input and stores salted verifiers in the seed transaction. Ordinary startup and repeated setup need no bootstrap passwords. The setup command generates and retains both in an owner-only file for the default local walkthrough. The fixed project-relative path `.local/staff-accounts.txt` gives the reviewer one documented command to retrieve both sign-ins, including when testing a custom database path. The Railway operator provides them temporarily from a trusted shell on the deployed service.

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

**Decision.** Run the same Node service in both environments. On Railway bind to `0.0.0.0` and its assigned `PORT`, use its public HTTPS origin and keep SQLite and its journals under the attached `/data` mount. Keep the HTTP listener available during intentional first setup and storage failure so users get unavailable feedback and the operator can reach the running container. Bootstrap there once via Railway SSH, then check the resolved database path and setup status. Use the dashboard's distinct Restart and Redeploy actions with the same volume.

**Rationale.** FR-05 and FR-09 require working local HTTP and hosted HTTPS on one service and one volume. The attached volume is available at runtime. Railway's Restart restarts the process in the existing deployment container. Redeploy starts the selected deployment again. Volume attachment limits deployment overlap, so redeploy can interrupt traffic. SC-05 and SC-06 need separate evidence and elapsed times from that environment. [Railway volumes](https://docs.railway.com/volumes) · [Volume limits and rollout behavior](https://docs.railway.com/volumes/reference#caveats) · [Public HTTPS](https://docs.railway.com/networking/public-networking) · [Railway SSH](https://docs.railway.com/cli/ssh) · [Deployment actions](https://docs.railway.com/deployments/reference)

**Alternatives considered.** Writing to the build or pre-deploy filesystem would miss the attached volume. A storage-gated deployment health check would require a separate bootstrap path before the container can receive traffic. The app reports storage failure through its normal user-facing paths and operator diagnostic.
