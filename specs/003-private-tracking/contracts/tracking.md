# Guest tracking interface

## Open a saved order

Ordering issues the full shareable `/track#<token>` URL on the configured public origin. A public GET for `/track` serves a generic shell. Read the URL-safe fragment in the browser and preserve it for bookmarking or sharing. A fresh browser needs only the full link. Show “Anyone with this link can view this order. Keep it private.” The pickup number is for the counter. The page provides no number search or directory.

## Read the order

**Request.** `GET /api/tracking` on the same origin, with `Authorization: Bearer <token>`. There is no request body or order selector. Resolve the tracking credential directly in the validated restaurant database. A staff cookie, checkout attempt credential or pickup number grants no tracking read. Guest requests may omit cookies entirely. Confirmation and tracking use the same endpoint and projection. [Ordering interface](../../001-guest-pickup-ordering/contracts/ordering.md) · [Staff interface](../../002-staff-fulfillment/contracts/fulfillment.md)

**Success.** Return 200 and a single JSON object. Select these public fields explicitly. Amounts on the wire are whole CRC, times are instants with UTC offsets, and the UI formats whole colones with ₡ and grouped thousands. Show both dates and times in the restaurant zone, America/Costa_Rica, labeled for a guest whose device may use a different zone.

| Field | Content |
| --- | --- |
| `pickupNumber`, `submittedAt` | Stable display number and acceptance instant. |
| `lines[]`, `totalCRC` | Accepted lines in order, each with `name`, `quantity`, `unitCRC`, `subtotalCRC`. Exact accepted total. |
| `status`, `guidance` | One of the five recorded states and its matching English next step. At Ready, display the returned pickup number beside the restaurant’s prescribed instruction and include it in the accessible message. |
| `cancellationReason`, `demoContact` | Only on Cancelled. The exact confirmed reason as plain text, and the demo address with its label. |
| `checkedAt` | Server instant for this successful consistent read, including when the status has stayed the same. |

Use the five guidance rows in the [plan](../plan.md#what-should-i-do-about-pickup-and-payment--c3). Omit collection and payment prompts in both final states. Never infer a payment event from Collected. Only the guest projection may cross this boundary. Exclude internal IDs, staff identities, drafts, revisions, audit entries, account details and credentials from the response.

| Other result | Contract and effect |
| --- | --- |
| 401 · invalid link | For missing/malformed bearer or an unrecognized token after a definitive lookup in the healthy installation, return the same generic invalid-link result. The standalone tracking page clears all order data and says “Check the full saved link.” A guessed number yields no existence signal. On receipt return, the ordering interface preserves the locally saved proof and clears live progress. |
| 503 · unavailable | Storage, installation, required data or service could not support a trustworthy read. Return a generic unavailable result. The page applies first-failure or stale behavior and automatically checks again. Network errors, timeout, unreadable or unexpected replies are also unavailable. Only the agreed invalid-link result can invalidate a well-formed link. |
| Unsupported request | Reject order selectors, query credentials and other unexpected query parameters with a generic 400. Mutation methods return 405. No protected fields, alternate lookup or write side effects. |

Use `Cache-Control: private, no-store` on private reads and errors. Bypass framework, fetch and service-worker caches for this API. Only public shell assets may be cached. Keep tokens out of request paths, query strings and referrers. Exclude headers containing credentials, fragment URLs, receipt bodies and internal diagnostics from logs, analytics and public errors. Direct staff queue, detail/history and change routes enforce their own session and authorization rules.

## Present the result

Group progress under a stable heading. Keep status, check time, warning and guidance adjacent in visual and screen-reader order. Put the uncertainty first in a stale view and label its status and directions in the past tense. Keep cancellation text available when navigating the stale section. Use a persistent polite, atomic live region for concise changes in plain English. The rest of the receipt stays discoverable through headings and labeled content. Avoid announcing the entire receipt or every check time. Clear the old region and discard queued application messages on a link switch. Publish an announcement only for a result accepted by the active view. [View state](../data-model.md)

Use stable DOM elements, visible focus, labeled controls, usable touch targets and text-based meaning. Preserve active input, selection and focus through refresh. Allow text to wrap and scale on phone and desktop. Opaque surfaces and static updates work with reduced transparency and motion preferences. Verify what people actually hear during a failure and recovery. [Quickstart](../quickstart.md)
