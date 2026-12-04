# Implementation plan — Guest pickup ordering

**Reviewed for task generation · 2026-12-03 · branch `plan/guest-pickup-ordering`**

Baseline: [reviewed A1–A5 specification](spec.md) and [constitution v1.0.1](../../.specify/memory/constitution.md).

## An ordinary lunch order

1. **Browse (A1).** At noon a guest opens Mesa Tica. The page shows restaurant-local hours and opening state, pickup only and payment at collection. The English menu lists Meals, Sides and Drinks in supplied order, with descriptions and whole CRC prices. Fish casado remains visible at ₡5,000 with “Unavailable” beside its disabled Add control.
2. **Build the meal (A2).** Add Chicken casado twice and Iced tea once. The browser remembers two rows. The cart shows 2 × ₡4,500 = ₡9,000 and 1 × ₡1,000 = ₡1,000. A guest can leave and return with this selection. Quantity fields keep invalid text for correction beside the dish, preserve the last valid quantity, and block review until corrected. Removal is explicit. Removing the last line gives a link to the menu.
3. **Review and place (A3).** Refresh current terms for every selected dish. Show quantities, unit prices, subtotals and **₡10,000 due at pickup**, taxes included. Review creates zero tickets. The guest needs no account or contact details. Only “Place order” authorizes submission. The browser first saves the reviewed lines, total and unique attempt secret together, freezes editing and announces “Placing your order.” If saving fails before send, tell the guest the order was never sent and keep the review editable.
4. **Accept.** Inside one SQLite transaction the server consults the recorded decision, restaurant clock and current menu as described below. The commit of the Received order, its accepted lines, private token and attempt decision is the point of acceptance. The restaurant now has one ticket it can fulfill. The response reports a committed result.
5. **Keep confirmation (A5).** Show the number, accepted lines, ₡10,000 and actual status. For Received, tell the guest to wait and pay at collection. Label the accepted price “Order total.” Explain that the items and price are fixed. Staff update fulfillment status and can cancel an active order. Save the receipt and link as the purchased basket is cleared. Offer View progress, Copy tracking link and bookmark guidance. Anyone holding the link can view this order. A later purchase leaves this receipt reachable.

## When the meal changes

Suppose Chicken casado costs ₡4,600 when the server decides. Record a definitive rejection with the old and new prices for chicken and zero tickets. Return both original quantities to the cart, identify the change and show ₡10,200 for fresh review. A decrease also needs the guest's agreement. If chicken sold out or was removed, keep its named row marked for removal or replacement, keep the tea, and block Place order until every issue is resolved. Show all affected dishes together. A restock permits a new deliberate attempt. The old rejection and any earlier accepted meal keep their original terms.

For a new decision, service runs from 10:00 AM inclusive to 9:00 PM exclusive in America/Costa_Rica. A review left open over closing retains its selection. Show the next scheduled opening with local weekday/date when needed. For an empty weekly schedule show “Demo contact — not monitored” and demo-contact@example.invalid. An empty menu explicitly says ordering is unavailable. While closed an ordinary cart stays editable.

## When the response is lost (A4)

At 8:59 PM the restaurant accepts the meal and the connection drops. After 9:00 PM the returning browser finds the frozen ₡10,000 basket. It shows both actions directly and explains their effects before the guest chooses. **Check order** reads the recorded decision. **Retry safely** asks the restaurant to process the exact saved attempt again. Reopening or reconnecting can check the saved attempt. Only the guest choosing Retry safely can resubmit it. If the service is unreachable, the saved basket remains readable and explains why the result is still unknown. When the menu is reachable the guest can browse it. Cart edits and new checkout stay unavailable while pending.

| Server evidence | What the guest sees and can do |
| --- | --- |
| Original acceptance | Either action returns the same number, private link and accepted meal, plus current status, even after changes or closing. Clear the purchased selection only as the confirmation becomes available. Concurrent retries yield one ticket. |
| Recorded rejection | Either action returns the original correction even after restock or reopening. Restore the selection, show current hours separately and allow editing. Only a fresh explicit submission can produce a new ticket. |
| No decision on a successful check | “We don't know yet whether your order was accepted.” Keep the basket pending and both actions available. A check writes nothing. |
| Retry reaches the authoritative store with no decision | Serialize with all earlier submissions. If still valid during service, accept once. If closed or terms changed, commit the correction with zero tickets. |
| Database unavailable, lock deadline, ambiguous commit or response lost again | A final outcome has yet to reach the guest. Preserve the attempt and offer wait, Check order and Retry safely. A missing response gives no ticket count. |

## Confirmation and accessible next actions

Use one status-to-guidance mapping shared with private tracking. Received and Preparing mean wait. Ready names the Mesa Tica pickup counter and tells the guest to show the number and pay. Collected confirms the handoff. Cancelled shows the confirmed reason and labeled demo contact. Both terminal states retain the total and omit payment and pickup prompts.

On reload, browser back or returning to the tab, read current progress using the saved link. Show loading or clearly mark previous status **and its guidance** last known until a current read succeeds. Preserve the link through failures. “Last checked” comes only from a successful read. If copying fails, expose the selectable full link, manual-copy instructions and keyboard focus at the fallback. If saving the confirmation fails, keep the receipt visible and say “Save this private link before leaving.” Preserve any saved pending record so the guest can recover on return.

Use labeled native controls, visible focus, a logical reading order, text beside disabled actions, and inline errors associated with the quantity field. After a deliberate submit, move focus to the correction summary or confirmation heading when the view changes. Link each correction to its row. Use a live region for progress, total changes, recovery, stale status and copy feedback. Background refresh preserves focus and typing. Test narrow screens, large text, target size, contrast and reduced motion. Use opaque surfaces so meaning survives transparency preferences.

## Technical context and project structure

One Next.js App Router application serves local browsers and Railway HTTPS from the Node runtime. Proposed baseline is Node 24, TypeScript, React, ordinary CSS and SQLite (`node:sqlite`). Pin compatible framework/runtime versions and the lockfile at implementation. The local database file and Railway volume use the same schema and explicit setup. Mutable menu, checkout and status reads bypass framework and HTTP caches.

### Shared frontend and development tooling

Guest Ordering establishes the application and shared tooling during initial setup. Guest ordering supplies the first menu and checkout components. Pin Vercel UI SDK (`@ui-sdk/core` and `@ui-sdk/react`) as application dependencies and commit the npm lockfile. Build every screen from Mesa Tica components. Keep reusable UI SDK components and their CSS theme in `src/components/ui/`. Add a shared component with its first use. The theme defines typography, spacing, interaction states and focus. Preserve semantic headings, lists, prices and native controls. Keep the menu server-rendered and put browser-dependent interaction in client components. [UI SDK](https://github.com/vercel-labs/ui)

Feature code owns decisions about the order. For example, tracking determines whether Ready is current or last known. The shared status component presents the supplied guidance visibly and accessibly. Staff fulfillment owns the cancellation draft and confirmation, while the dialog handles keyboard interaction and focus.

Configure Ultracite once in the same scaffold, with Oxlint for linting and Oxfmt for formatting. Pin the development dependencies. Expose `npm run lint` for the non-writing `ultracite check` and `npm run lint:fix` for `ultracite fix`. Scope both commands to maintained application code, tests and their configuration so they preserve the Spec Kit artifacts and generated build output. From a clean checkout, PR verification uses `npm ci` and runs the non-writing check alongside type checking and tests. Review autofix diffs before committing. [Ultracite for Codex](https://www.ultracite.ai/agents/codex)

Proposed source layout at repository root:

```text
src/app/               menu, cart, review and confirmation pages, same-origin route handlers
src/components/ui/     shared UI SDK components, React adapter integration and theme
src/ordering/          guest components, browser state, price math and checkout transaction
src/restaurant/        shared restaurant/menu reads and opening policy
src/orders/            accepted ticket and guest-facing order projections
src/db/                connection, installation checks and schema
public/                public offline shell for pending checkout and saved confirmation
tests/                 price/time units, real SQLite integration, browser journeys
```

One developer can inspect review, the transaction and the receipt in sequence. Ordering builds the shared local installation against the Operations contract. Operations completes the operator diagnostics, availability command and hosted configuration and verifies shift readiness. Staff fulfillment consumes the committed ticket. Private tracking owns current reads and ongoing refresh. See the [interface contracts](contracts/ordering.md), [data model](data-model.md) and [design decisions](research.md).

## Constitution check

| Principle | Before design | Phase 1 design review |
| --- | --- | --- |
| I. Honor accepted work | Guests and staff depend on the reviewed agreement. | Immutable accepted lines and a unique decision in one transaction preserve prices, number and ticket count. Repricing returns control to the guest. |
| II. Recover from the recorded outcome | Lost responses and stale views require different actions. | Read-only check, same-attempt retry, final rejection, atomic receipt retention and last-known labels make the difference observable. |
| III. Limit access to the task | Checkout requires only a meal selection. | Attempt possession scopes recovery. A separate high-entropy link reads one guest projection. Staff access is checked by fulfillment. |
| IV. Make the next action understandable | Every outcome needs an independently reachable action or an explanation to wait. | Persistent messages, labels, focus behavior and the participant scenarios cover corrections, pending decisions and confirmation. |

Both planning gates pass at design review. The [quickstart](quickstart.md) maps each claim to local, hosted or participant evidence. The [acceptance checks](../../context/acceptance.md) and [A1–A5 diagrams](../../design/traceability.md) supply the review examples. Timing and usability figures remain targets.
