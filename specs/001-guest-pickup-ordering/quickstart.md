# Walk a guest through pickup ordering

This is the validation guide for the proposed implementation. Commands below define the intended local entry points. The repository currently contains planning artifacts. All observations in this guide are pending.

## Prepare a local shift

Use Node.js 24, npm, a writable local directory and two independent browser profiles. Run from the repository root. Use a fresh directory for a new drill and retain it through the restart cases.

```sh
mkdir -p .local/guest-review
export MESA_DB_PATH="$PWD/.local/guest-review/mesa.sqlite"
npm ci
npm run db:init -- --new
npm run dev -- --hostname 127.0.0.1 --port 3000
```

Open http://127.0.0.1:3000. Setup should create the supplied nine dishes, local hours and zero orders. Use the operations setup contract for database setup and staff test access. Run the ordinary UI journey during local service hours. For repeatable boundary cases the integration/browser harness starts a test-only instance with an injected server clock and a temporary copy of the fixture database. Provide controls in the test harness for changing a dish, delaying requests and discarding **a response after commit**. Keep these controls out of deployed routes.

From the project root, run the planned `npm run lint` check for the shared frontend and application code. Planned test entry points are `npm test` (price/time logic and transactions against real SQLite) and `npm run test:e2e` (browser scenarios below). For offline reload and production serving, also run `npm run build` and `npm run start -- --hostname 127.0.0.1 --port 3000` against the same prepared data after stopping the dev server. During ordering development, inspect committed tickets through a read-only database connection. Once the other features are available, make a fresh authorized queue read, open its ticket by pickup number, and separately open the issued tracking link as a guest. Compare the accepted meal, total and status for that order. Record each handoff as verified only after observing it through the receiving feature.

## 1. Follow the money from menu to ticket (SC-01)

- Compare menu groups and descriptions with the [supplied menu](../../context/restaurant-and-menu.md). Try Fish casado at ₡5,000. Its unavailability is visible and Add is disabled.
- Add one chicken, one cheese empanada and two teas. Read ₡7,900. Increase tea to three for ₡8,900. Restore tea to two, then remove the empanada for ₡6,500. Enter 0, −1, 1.5 and text. Each error identifies the row, blocks checkout and permits correction or explicit removal. Remove all and follow the empty-cart route to the menu.
- Add chicken twice and tea once. Close and reopen the same browser. Verify two rows and ₡10,000. Review and inspect the store before placing. Count zero new tickets. Place explicitly and observe progress. Compare the number, both names, quantities, unit prices, subtotals and full total across review (meal and price), receipt and the single Received staff ticket. Confirm the cart clears and the link opens that same order. No contact fields or extra fees.
- In separate runs change chicken to ₡4,600 or ₡4,400 after review. Submit at the original price. Expect zero tickets for that attempt, two retained quantities and either ₡10,200 or ₡9,800. Check and retry the rejected attempt after restoring the old price. Both return the original correction. Review current terms and deliberately place a fresh order.
- Keep the total at ₡10,000 by changing chicken to ₡4,600 and tea to ₡800 after review. The original attempt identifies both price changes, retains both quantities and creates zero tickets. After fresh review and explicit submission, compare the two revised lines (₡9,200 and ₡800) on the receipt and the single kitchen ticket.
- Keep an earlier accepted ticket. In a second profile review chicken and tea, then mark chicken sold out. Refresh the menu and submit the existing review. Identify chicken, preserve tea and both quantities, require removal/replacement or restock and fresh review. Verify earlier accepted lines/status survive. Repeat for a deleted dish and multiple simultaneous corrections.
- Test acceptance at 10:00 AM, just before 9:00 PM and at 9:00 PM restaurant time, including a device in another zone. At closing show next day's dated opening, allow ordinary cart edits and disable new checkout. Repeat with an empty schedule (labeled demo contact only) and an empty menu (ordering unavailable).

## 2. Lose the answer and find it again (SC-02)

Start each row with two chicken and one tea. Save the initial count and inspect the database after the run. Close and reopen the same browser with its data intact. Throughout uncertainty, verify the read-only two rows, quantities and ₡10,000 across menu, checkout and reload. Check order and Retry safely are independently reachable even after close.

| Arrange the interruption | Act | Pass condition |
| --- | --- | --- |
| Commit at 8:59 PM, discard the response, advance past closing, change the menu and advance the ticket to Ready. | On separate runs choose Check first or Retry first. Also release two concurrent retries together. | Original number and link, same accepted ₡10,000 and current Ready guidance. One ticket and one Received event. No fresh checkout while closed. |
| Commit a sold-out rejection, discard its response and restore availability. | Use each recovery action directly, during service and after close. | Original rejection, zero orders forever for this attempt. Cart editable with current hours shown. |
| Drop the first request before delivery. | Check during service, then check after closing. Retry after closing. | Each check leaves the missing decision untouched. Only the retry settles closure, creates zero orders and restores editing. |
| Same undelivered request during service. | Retry with unchanged terms, then repeat separately with a changed price. | One acceptance, or a recorded correction requiring fresh review. |
| In the real SQLite integration test, force a rollback after inserting the order and before commit. Keep the restaurant open and the reviewed terms valid. | Inspect committed records, check the saved attempt, then retry it. | Before retry there is no ticket, order line, Received event or decision for this attempt. Check returns unknown. Retry produces exactly one complete Received ticket at ₡10,000 and one accepted decision. |
| Lose the response, then reopen the ordering page offline in the same browser with local data intact. | Inspect the pending meal. Try Check and Retry while offline. Reconnect without pressing Retry again, then check. | The frozen meal and both actions remain reachable. Reopening or reconnecting sends zero checkout submissions. A failed read leaves the outcome unknown. A successful check shows the recorded result if one exists. |
| Hold one valid submission inside the transaction while its duplicate and a menu change wait. | Release writers, including a run crossing closing. | A committed earlier decision always wins. Each attempt has one terminal result, zero or one ticket as appropriate and no partial lines. |

Repeat a lost-response acceptance and a recorded rejection after stopping and restarting the application against the same database. Compare the number, link, meal, status, rejection reason and counts before and after. While the expected database is unavailable, check and retry from the pending browser. Both actions leave the basket pending and available for recovery. Verify the service has neither created a replacement database nor declared a rejection. Reattach the original database and recover again.

Use separate profiles for identical baskets, accept one and reject the other. Each saved attempt reveals only its own outcome. Check with a newly generated credential and with the pickup number alone. Neither discloses an order. Repeat simultaneous placements from two tabs reviewing the same cart revision. Expect one pending identity. Once recovered during service, deliberately order the same meal again. Expect two numbers and two links, each opening its own meal, with the first receipt still reachable.

For REQUEST send malformed JSON and then a wrong content type with an already accepted key and an already rejected key. Expect 400 and 415 respectively, zero private details and unchanged decisions, orders and history. Valid recovery and a fresh valid order still work. Also send different well-formed rows with a decided key. The original result stands.

## 3. Keep proof and decide when to collect (SC-04)

1. Save the number and compare the link before and after immediate reload and navigation away/back in the tab. Observe a private status read, zero submissions and an empty purchased cart. Verify Copy tracking link announces success. Deny clipboard access and use the selectable full link and manual-copy instructions. Open the saved link in another browser.
2. Exercise Received, Preparing, Ready, Collected and Cancelled through direct or recovered confirmation. Match the original meal to the current status and its instructions. Ready includes counter, number and payment. Both final states have zero prompts to collect or pay. Check the guest projection excludes staff data.
3. Complete a successful private read showing Ready, advance the ticket, disconnect and hard-reload the receipt route after its offline shell was installed. Link and accepted meal remain visible. Ready and its instructions are labeled last known. Preserve the actual prior successful check time. With no prior read, omit that time. Reconnect while still failing reads, then allow one successful read. Only that success clears the warning. A delayed older read cannot undo it.
4. Force browser saving to fail **before send**. Verify zero checkout submissions, an editable review, and a message that nothing was sent. Separately, fail **receipt retention after commit**. The guest sees their accepted receipt and a save-before-leaving message. Exercise copy and manual copy. Restore storage and recover from the intact pending record. One ticket. A late response must leave a newer cart intact.

## 4. Observe accessible decisions (SC-03)

Observe guests complete the journey using a keyboard alone and using a screen reader. On phone and desktop, check reflow at enlarged text, visible focus, contrast, target size, reduced motion and stable focus through updates. Record device, browser, assistive technology, scenario and observed action. Have the guest remove a cart line using the keyboard and continue with a remaining dish. After removing the final line, observe whether they can return to the menu from the empty cart. Record where focus lands and any help needed. At invalid quantity, ask which dish needs attention and have the guest correct it. After price change, ask what they would pay and have them decide whether to proceed.

With the response lost, ask what each recovery button would do **before** either is chosen. For accepted, rejected and unknown outcomes, ask what the restaurant has established, whether the meal can be edited and what to do next. On a stale Ready receipt, ask what is known about pickup now and have the guest choose their next action. Observe waiting, correction and manual copy without coaching. Record errors, help and abandoned actions. DOM assertions and automated accessibility checks supplement these observations.

## 5. Record hosted evidence and proposed targets

On a Railway test installation record commit, runtime, public HTTPS origin, single service instance, configured port and listen address (0.0.0.0), volume mount and database path (for example /data/mesa.sqlite). Initialize deliberately with the volume mounted at runtime. Verify live reads, acceptance, link generation and network-only private reads on that origin. Using a disposable order, open its copied link in a fresh browser and confirm that it shows the correct order. Inspect the application logs and Railway HTTP logs for those requests. The page and read paths should be `/track` and `/api/tracking`. Confirm the token is absent from both logs. Record the result without copying credentials into the evidence. Exercise a restart and a redeploy separately with the same volume. For each, recover the accepted and rejected attempts and place a deliberate fresh order during service. Record which observations were made, ticket counts, link equality and observed downtime for that interruption. Keep private tokens out of the record. Local restart evidence cannot establish hosted persistence.

- **Q-SUBMISSION, proposed sample.** Exercise 100 valid, repeated, lost-response and rejected cases. Record the mix, concurrent runs and per-attempt ticket counts. Any duplicate or acceptance of a definitive rejection fails the functional requirement.
- **Q-MENU, proposed performance target.** In 15 minutes start with 20 active tickets, 20 guests, 20 tracking pages and three active staff sessions. Submit 30 distinct valid orders, verifying each appears once. On connections of at least 10 Mbps target 95% of menu loads finishing within two seconds. Time each load from navigation until the current menu, prices, availability and applicable ordering controls are usable. Count failed or unfinished loads as misses in the full sample. Record environment, connection, load count, timings and failures.
- **Q-USABILITY-ORDER, proposed participant target.** Observe 10 first-time users ordering three items. Target at least nine completing unaided within three minutes. Record completion, elapsed time and help for each participant.

Review evidence should identify the environment, inputs, expected result, observed result and remaining checks. A result obtained with a controlled clock or simulated response loss should identify that condition.
