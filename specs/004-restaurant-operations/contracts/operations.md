# Restaurant operations interfaces

These are planned command and workflow contracts for the same app that serves the [guest menu and checkout](../../001-guest-pickup-ordering/contracts/ordering.md), [staff queue and detail](../../002-staff-fulfillment/contracts/fulfillment.md), and [private tracking](../../003-private-tracking/contracts/tracking.md).

## Setup and runtime

The operator has command execution and file access as the trusted local installation owner or through authorized Railway deployment access. Browser guests, tracking-link holders and both staff accounts have no operator command or route. Protect the SQLite directory and configuration with OS access controls or the hosting account's access boundary.

| Setting | Local default or input | Railway review configuration |
| --- | --- | --- |
| `MESA_HOST` and `PORT` | `127.0.0.1` and `3000`. The documented launcher also accepts Next's `--hostname` and `--port` overrides. | `0.0.0.0` and the Railway-assigned `PORT`. Point public networking to this port. |
| `MESA_PUBLIC_ORIGIN` | `http://127.0.0.1:3000`. Set it to the actual browser origin when overriding either listener setting. Non-Secure staff cookies are allowed only for explicit local loopback HTTP. | Full public HTTPS origin of the Railway domain. Use that origin for staff POST validation and newly issued private links. Require hosted HTTPS and Secure staff cookies even though the app listens behind the Railway proxy. |
| `MESA_DB_PATH` | `.local/mesa.sqlite` relative to the project root. A custom absolute path selects a different data location. | `/data/mesa.sqlite` on the attached `/data` volume. Check the runtime mount and resolved path before bootstrap and ordinary use. Refuse a missing mount or a path outside it. |
| `MESA_INSTALLATION_ID` | The UUID returned by explicit setup. Save it in private local runtime settings independently of the data location. | Pin that UUID in the service's environment, independently of the volume. |
| `MESA_LUIS_PASSWORD`, `MESA_ELENA_PASSWORD` | Distinct, privately generated bootstrap inputs for `luis` and `elena`. | Supply privately to the one-time command in the operator's runtime shell. |

Implementation will exclude `.local/` and local runtime settings from Git. Keep passwords, cookie values, checkout secrets and private links out of command arguments, repository files, logs and shared review records. Store only salted password verifiers in the database. Credential inputs are needed only by deliberate first setup. The operator shares each employee's password through a private channel.

| Action | Observable result and next action |
| --- | --- |
| `npm run --silent db:init -- --new` | Requires no expected ID in configuration, private bootstrap passwords and a previously unused target filename. Create one installation with the supplied menu, hours and two accounts and zero orders. On success, standard output gives the new UUID for runtime configuration. Diagnostic text goes to standard error. If setup is interrupted, inspect the deliberately chosen initial path before proceeding. |
| `npm run db:init` | Requires an expected ID and existing matching, usable storage. Print that setup is already complete and exit successfully without writing anything. A storage or identity failure exits unsuccessfully with operator guidance to restore the original data. |
| `npm run db:status` | Read-only operator diagnostic. Report verified identity, resolved SQLite path, schema compatibility and current restaurant-local time and ordering interval when available. On failure report a cause such as missing mount, missing file, empty/uninitialized data, identity mismatch, unreadable or incompatible data, or an unset installation ID. Explain which configured setting or original data location to check. A brief lock/read failure offers retry. A successful diagnostic establishes a current storage read. |
| `npm run db:status -- --inspect-new` | Read-only inspection for an interrupted first setup with the expected ID still unset. Show a candidate UUID only if the explicitly chosen new path holds a complete initialized database. Once the operator confirms the bootstrap target, they can record that ID. Register identity through runtime configuration. |
| `npm run dev` or `npm run start` | Bind to the configured address and port and verify existing data. Service starts a diagnostic-capable listener. Valid runtime configuration and matching storage enable the normal routes. Otherwise report an actionable operator diagnostic and make data-backed routes unavailable. Preserve the expected ID and original storage for recovery. |

On an established installation, missing or empty storage yields unavailable menu/order data and 503 where a data response can be sent. Valid pending attempts stay pending even if a read or safe retry fails. A well-formed retained tracking link yields unavailable updates. Track unknown-attempt or invalid-link results only after the appropriate successful lookup in the expected installation. An authorized All queue with zero rows and a current checked time is healthy. A failing queue uses the existing first-load or stale behavior. Keep protected data behind the session boundary. [Staff failure and access rules](../../002-staff-fulfillment/contracts/fulfillment.md#expected-outcomes-of-a-change)

## Change availability

`npm run menu:availability -- chicken-casado sold-out` or `npm run menu:availability -- chicken-casado available` sets one recognized dish on the verified installation. The stable IDs follow the seed names: `chicken-casado`, `vegetarian-casado`, `fish-casado`, `beef-empanada`, `cheese-empanada`, `garden-salad`, `plantain-side`, `horchata` and `iced-tea`. A repeated set still confirms the named dish and state, for example **Chicken casado — sold out** or **Chicken casado — available**. The reply describes the state established by that invocation. For an unrecognized dish or state, return a nonzero exit and explain the input correction. For failed or unconfirmed storage writes, report the problem and allow the same desired setting to be retried. These commands never write a checkout decision, ticket or staff event.

The next menu read after commit shows the flag in text and in whether Add is enabled. A previously reviewed basket is still editable after a rejection. For a valid submission with no recorded decision, evaluate availability and hours under the checkout write lock. Preserve frozen attempt inputs on failure to establish an outcome. A decided attempt returns its original outcome even when the dish is available again or ordering has closed. Kitchen detail and tracking use accepted snapshots throughout.

## Check ordering and resume a shift

Start by checking the configured weekly schedule in restaurant-local time. Use the current menu and operator diagnostic when available. During an interruption, the previously recorded schedule can guide when to retry. Record uncertainty if the current applicable schedule cannot be established. For the supplied hours, opening is 10:00 AM inclusive and closing is 9:00 PM exclusive. A valid schedule with no opening shows the labeled demo contact and no reopening time. During scheduled closure, verify existing fulfillment, tracking and accepted-attempt recovery when reachable. Wait for open hours to verify a new acceptance.

| Ordering observation | What the operator can report and do |
| --- | --- |
| Scheduled closure established | New orders closed as scheduled. Use the posted schedule for the next attempt and continue current fulfillment where available. |
| Open hours and unavailable established | An authoritative service response reports unavailable, or the operator confirms a service/storage outage from runtime diagnostics. Report ordering unavailable and restore the original service and storage. Keep any sent checkout pending and use Check order upon recovery. |
| Open hours and a current valid checkout verified | Record the guest's accepted receipt and an authorized All read initiated afterward containing the number once. For the resumption drill use a distinct new checkout and verify it as Received. |
| Inconclusive | A cached menu, stale queue or failed client check alone leaves ordering unconfirmed. Repeat the failed current read or check operator diagnostics. Recover an already-sent attempt with Check order or its original Retry safely. If only the kitchen check is missing, repeat it for the same receipt. |

On an initial failed staff read show that the queue is unavailable and offer a fresh read. After a prior success retain last-known rows with the last successful check time and a visible stale warning while authorization permits. Session loss follows the existing staff lock behavior. A successful current All read records its filter and checked time. Make warnings, action guidance and outcomes available in text and through the existing accessible status feedback.

Use the [interrupted shift walkthrough](../quickstart.md#3-run-an-interrupted-shift) to reconcile the original stored ticket, recover its original checkout result, finish the ticket and observe guest progress through its original link. For the next distinct checkout, All means the complete current authorized queue across statuses. Start the read only after the guest has received the new confirmation. Record the original and new findings independently.

| Post-confirmation result | Evidence and next action |
| --- | --- |
| Complete All response contains the new number exactly once as Received, with the original still Collected | Record current kitchen receipt and original completion. Confirm resumption after the other ticket and guest observations also succeed. |
| Complete All response omits the new number | Record the confirmed guest receipt and that its kitchen ticket was missing from this read. Verify the All filter, installation and origin, repeat a fresh read for the same number, and reconcile the discrepancy using the receipt and read time if it persists. Keep full resumption unconfirmed. |
| Read is unavailable, unauthorized, incomplete or stale | Record the confirmed guest receipt and unknown kitchen visibility. Restore connectivity or sign in as appropriate, then start a fresh authorized All read for the same number. Keep full resumption unconfirmed. |
| The number appears more than once, the case's controlled Received state differs, or the original ticket fails its final check | Record the actual numbers and statuses and reconcile current detail/history. Verify a further distinct test only if an intervening staff action made the isolated observation inconclusive. Keep full resumption unconfirmed while the discrepancy is unresolved. |

In either split result keep verified fulfillment and tracking evidence and withhold confirmation of full resumption. Keep the new receipt for reconciliation and leave that checkout alone. For a lost staff response, check current detail and attributed history before any further choice on that ticket. If staff report a physical handoff against a recorded Cancelled ticket, reconcile the number, staff account of handoff and history. Preserve Cancelled and its history. A second handoff or payment is never due. [Staff handoff exception](../../002-staff-fulfillment/spec.md#user-story-2--prepare-and-hand-over-the-accepted-meal-priority-p1)
