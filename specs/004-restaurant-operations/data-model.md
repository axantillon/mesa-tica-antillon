# Records for opening and running a shift

## Restaurant and staff

| Record | Fields and relationships | Integrity rule |
| --- | --- | --- |
| Installed restaurant | One set of restaurant settings and a supported schema version. Holds Mesa Tica display name, CRC currency, English pickup and payment instructions, demo contact label and address, and `America/Costa_Rica` zone. | A successful explicit seed commits schema and required configuration together with the menu, schedule and employees. Ordinary startup and repeat setup require a complete supported installation. |
| Weekly opening | Local weekday, start and end wall-clock times. Seed one 10:00–21:00 interval per day. | Start is inclusive and end exclusive. Interpret instants in the configured zone. An empty valid schedule means closed, with no next opening. A failed read yields no current hours decision. |
| Category and dish | Ordered categories. Each dish has a stable unique ID, category and position, English name and description, integer unit price in CRC and available flag. Seed all nine entries in supplied order, including unavailable Fish casado. Use `chicken-casado` as the stable Chicken casado ID. | The operator command changes only `available` on a known dish. The historical dish ID and accepted terms already stored on an order line survive changes to the live menu. |
| Employee and session | Stable employee ID, unique login, display name, enabled fulfillment permission and per-account salted verifier. The existing staff session references that identity. | Seed `luis` and `elena` once with distinct verifiers and equal rights. Store no provisioning plaintext in SQLite. Setup preserves identities, permissions and password verifiers. Authorized staff actions supply their actor and time to the existing history. |

Use the [supplied restaurant and menu](../../context/restaurant-and-menu.md) as the seed authority. Validate required settings and schema independently of whether valid menu, schedule or queue queries return any rows.

## Binding decisions and work owed

| Existing record | Role during availability changes and recovery |
| --- | --- |
| Pending browser attempt and saved confirmation | The original browser retains the attempt credential and reviewed basket before sending. Its matching acceptance creates a receipt with the original private link. Definitive rejection restores the editable selection and correction. Unavailability leaves the attempt pending. |
| Durable checkout decision | The unique attempt digest maps to its original committed rejection or to one accepted order. A read of the outcome has no write effect. A valid retry returns that outcome before re-evaluating hours or availability. An absent decision in a healthy store is unresolved. |
| Accepted ticket and lines | The same ticket backs both guest and kitchen reads. Preserve internal identity, unique pickup number, submission instant, accepted names, quantities, unit prices, subtotals, total and tracking token. A state change advances only fulfillment state, its revision and history under the existing contract. |
| Staff history | Received is recorded with checkout. Each later committed change carries the ticket revision, prior and resulting statuses, employee identity and server instant. Staff read current detail and attributed history together, displaying restaurant-local times. |
| Private tracking projection | The original token reads the same order in a coherent snapshot. Show status, accepted guest fields and current guidance. The projection excludes staff identity and history. |

See the [ordering data model](../001-guest-pickup-ordering/data-model.md), [staff data model](../002-staff-fulfillment/data-model.md) and [tracking data model](../003-private-tracking/data-model.md).

## Commit and recovery boundaries

- New setup exclusively reserves a new database filename and seeds the installation in one SQLite transaction. A failed transaction leaves no usable installation. Repeating setup on a validated installation has no write effect. A path with unexpected contents is an operator diagnosis.
- Keep the configured SQLite file and its rollback journal in the same directory. Verify schema and required settings before allowing any writes. Use foreign keys, durable commits and a bounded lock wait. Leave original files intact and stop the app before changing the configured path or remounting.
- The availability setter and first checkout decisions serialize with short SQLite write transactions. A failed or ambiguous write receives no success acknowledgement until the recorded result is established. A repeated setter targets the same desired value. A lost fulfillment response is resolved through current detail and history under the staff contract.
- Use the quickstart's review record for evidence. Keep claim, environment, case, observed timestamps and reasons for any unverified observation. Keep the full tracking link and pending browser credentials in the private test context. Reports can use the pickup number and a verified link-equality observation. The application needs no new durable record of a resumption check. [Validation guide](quickstart.md)
