# Verify restaurant setup and shift operation

Use these exercises to review the integrated application. Use Node.js 24, npm, a writable local directory, a private editor or password manager, and independent browser profiles for the guest and two employees. Run from the project root. For order exercises use isolated data and the posted hours. Use a controlled server clock only in local tests. Use the actual restaurant clock and real requests on Railway.

## 1. Open the restaurant

### Fresh checkout and empty restart · FR-01, FR-02 · SC-01

Start in a fresh checkout with the local defaults and no Mesa Tica settings in the shell. Run these commands from the project root.

```sh
npm ci
npm run db:init -- --new
npm run db:status
npm run dev
```

From the project root, run `cat .local/staff-accounts.txt` to see the usernames and passwords for Luis and Elena. Open the menu at `http://127.0.0.1:3000/` and staff sign-in at `http://127.0.0.1:3000/staff`. Keep the credentials out of review captures. [Command and settings contract](contracts/operations.md#setup-and-runtime)

1. Compare the English public menu row by row with the supplied identity, pickup instructions, demo contact label, categories and order, descriptions, whole-colón prices and all nine flags. Fish casado remains visible and unavailable. Match the restaurant-local 10:00 AM–9:00 PM schedule. [Supplied restaurant and menu](../../context/restaurant-and-menu.md)
2. Sign in with each account separately and sign out. Before placing any order, stop the process and start it again with the same data path. Verify the menu still matches and both passwords still work. Initiate a current All read. Verify its successful check time and zero rows. Record what the reviewer uses to identify a healthy result.

### Nondefault configuration and populated repeat · FR-01, FR-02, FR-05 · SC-01, SC-05

Stop the default process. In a separate shell, set these values, create the data directory, then repeat the same setup, status and start commands. Use the same local sign-ins. Verify that the custom data directory contains no generated credentials and that Git ignores `.local/staff-accounts.txt`. In each new terminal, apply the same exports.

```sh
export MESA_HOST=localhost
export PORT=3101
export MESA_PUBLIC_ORIGIN=http://localhost:3101
export MESA_DB_PATH="$PWD/.local/alternate/mesa.sqlite"
mkdir -p -m 700 .local/alternate
```

1. Open the menu and staff sign-in at the configured origin and verify the diagnostic reports the chosen database path. During open hours accept one Chicken casado from this origin. Record the accepted number, time, meal, total and checkout result. Keep the confirmation and its original private link in the guest profile. Sign in over local HTTP as Luis and move it to Preparing. Sign out. Sign in as Elena, mark it Ready and sign out. Verify each change, employee and restaurant-local time.
2. Set Chicken casado sold out with the command below. Record restaurant settings, all menu flags, accounts, ticket, current All count, and attributed history. Run `npm run db:init` against the same alternate path with the bootstrap passwords absent. It should confirm that setup is already complete. Restart with these same settings.
3. Verify both existing passwords, two identities, nine distinct dish entries with the current flags, the same restaurant settings and the same All tickets. Recover the original result through the saved confirmation, reopen the same private link, and compare the exact ticket and history. Check the account and dish counts with the planned file-backed validation to detect any hidden duplicate. Record any step where the reviewer needs assistance.

## 2. Change availability

**FR-03, FR-04 · SC-02.** Use a separate initialized review installation during open hours. Accept one Chicken casado at ₡4,500. In another browser review one Chicken casado and one Iced tea for ₡5,500 and leave the review open.

1. Run `npm run menu:availability -- chicken-casado sold-out` twice. Record the named dish and resulting state from both runs. Load a fresh menu and verify the chicken remains visible at ₡4,500, Add is unavailable and the other dishes keep their flags.
2. Submit the previously reviewed basket. Verify the correction names Chicken casado and both original quantities remain editable. Verify zero additional tickets. Preserve the attempted request privately in the test harness for the later retry. Use the existing kitchen detail to match the first ticket's number, accepted chicken, quantity, price, total, status and history. Advance it through normal fulfillment.
3. Restart with the same data. Verify a fresh menu still shows the chicken sold out. Run `npm run menu:availability -- chicken-casado available` twice and verify the name and available state both times. Check the next menu allows adding chicken and the setter created zero tickets.
4. Replay the same valid original checkout request in the controlled browser test after availability returns. Verify the original correction and zero new tickets. Deliberately review and submit a fresh basket with chicken. Verify a current All read contains one new Received ticket. Try the availability action without operator shell access from guest, tracking and ordinary staff contexts and check that the stored flag and tickets remain the same. [Availability contract](contracts/operations.md#change-availability)

In the file-backed check, race a new, otherwise valid checkout with selling out its available dish during open hours. Control the write order on separate connections. If checkout commits first, expect one fulfillable ticket at the reviewed price even after the sellout. If the sellout commits first, expect a recorded correction and zero tickets for that attempt. In both runs the next menu read shows sold out. Use the same basket so only the order of the writes changes.

### Operator shift check

Use the current menu schedule or `npm run db:status` and compare the current time in
America/Costa_Rica with the applicable hours. The supplied schedule opens at 10:00 AM and closes
at 9:00 PM.

| Current evidence | Report and next action |
| --- | --- |
| Current schedule establishes closure | New orders are closed as scheduled. Continue existing fulfillment and checkout recovery where reachable. Use the posted next opening, or the labeled demo contact when the schedule has no opening. |
| Open hours established and the service reports unavailable, or runtime diagnostics confirm an outage | Ordering is unavailable. Restore the original process and storage. Keep a sent checkout pending and use **Check order** after recovery. |
| Open hours established, a new receipt is confirmed, and a current authorized **All** read started afterward contains the number once | Verified ordering and kitchen receipt. In the resumption drill, also check that the new ticket is Received and that original fulfillment and guest progress agree. |
| The current schedule, service, or kitchen result is uncertain | Ordering is unconfirmed. Repeat the failed current check or consult the runtime diagnostic. A cached menu, remembered schedule or stale queue can guide the next check. |

If status reports missing, empty or incompatible data, check `MESA_DB_PATH` and reattach the
original file or volume. For a temporary read failure, retry status. Reconcile an uncertain staff
write with current detail and attributed history before choosing another action. If someone
reports handoff on a recorded Cancelled ticket, reconcile the number, employee's account and
history. Preserve Cancelled and its history. A second handoff or payment is never due.

Keep staff completion, the current original-link result and the distinct kitchen receipt as
separate findings. If the link is stale, reopen the same link and obtain a current check.
For a confirmed new receipt missing from a complete All response, verify filter and origin
and repeat the read for the same number. If the read fails, is stale, incomplete or lacks
authorization, restore connectivity or sign in, then repeat. Escalate a discrepancy in number,
count or status with the receipt, read time and current ticket detail and history. Keep the
original findings, leave the new checkout alone and keep full resumption unconfirmed.

## 3. Run an interrupted shift

**FR-06, FR-07 · SC-03.** Use the following sequence for each controlled interruption. Use a different original and new order in every run.
The [local browser drill](../../tests/e2e/operations-resumption.spec.ts) shows how to let a
checkout commit, capture its result in memory, and abort that response in the originating
browser. Use a dedicated browser profile for this step. Preserve the original database and
origin for the whole exercise.

1. **Identify the service window.** Read the displayed local schedule and use `npm run db:status` when available to compare the current time in America/Costa_Rica. In local clock tests verify opening at 10:00 AM and scheduled closure at 9:00 PM, including a basket left open across closing. Verify existing work remains actionable, a normal basket stays editable and the menu is browsable. With a valid no-opening schedule, verify the labeled demo contact and absence of a reopening time. Recover an accepted attempt after closing. Verify any distinct new acceptance during open hours.
2. **Prepare evidence of work already accepted.** Submit a two-item order from a guest browser. In the review harness let checkout commit and retain its acceptance privately for comparison, then withhold the response only from that browser so its saved attempt remains pending. For hosted review, intercept only that test browser's response after the real request completes. Use the normal deployed app for all server behavior. In a staff profile mark the accepted ticket Preparing. In a separate guest profile open its retained private link and verify current Preparing with wait guidance. Record the number, local submission time, line names, quantities, unit prices, subtotals, total and complete history, including the Preparing employee and time. Leave a staff queue loaded with its last successful check time.
3. **Interrupt service during open hours.** Record the operation and the time it interrupts serving. Use the loaded staff page to observe a failed refresh and its last-known rows and timestamp. A stopped web service may prevent a newly opened page from loading at all. To verify the app’s first-read failure message, keep the app reachable in a separate browser test and fail the first authorized queue read before any rows load. Record an unreachable page and a rendered queue error as distinct observations. Apply the ordering check. An operator-confirmed stop or authoritative unavailability supports an outage result. Separately give the reviewer an inconclusive client read with no corroborating outage and observe which current check they repeat. A pending browser retains its original attempt. When exercising a brief hosted interruption, record whether each failure was actually observed. [Operator check](contracts/operations.md#check-ordering-and-resume-a-shift)
4. **Reconcile the original ticket.** Restore the process with its original durable data. Open current staff detail and match every recorded field and history event from step 2. In the still-pending guest browser use Check order, or Retry safely with the original saved attempt. Compare its confirmed number and exact private link with the original test receipt. Count one matching ticket in a fresh All read. Independently reopen the retained link and confirm Preparing with wait guidance.
5. **Finish the ticket and follow it as the guest.** Mark Ready and obtain a current read on the original link with pickup and payment instructions. Simulate handoff, then mark Collected and check the same link again for Collected with no collection or payment prompt. Verify exactly one Ready and one Collected event, each attributed to the correct employee and restaurant-local time. Inspect the guest view and guest response for absence of staff identities and internal history.
6. **Verify the next order.** During open hours deliberately submit a distinct valid order. Record when its new receipt renders. Leave it Received. After the receipt renders, have staff switch to All from another queue filter to initiate a new read. Have the guest show the new receipt before the employee initiates the read. Verify that action issued a new request and received a complete authorized All response. This sequence establishes the order even when the devices’ clocks differ. Verify the new number appears once as Received and the original number is still Collected.
7. **Decide whether the shift resumed.** Record the original checkout recovery, staff completion, guest progress and distinct kitchen receipt independently. Confirm full resumption only when all succeed. If a staff change is uncertain, open current detail and history to reconcile it before choosing another action. If a link still shows stale progress, recover a current read of that same link and retain the confirmed staff result.

### Exercise the two split results

In two independent trials, give the reviewer the verified handoff and current guest tracking evidence plus the distinct guest receipt. For one, present a complete authorized All response omitting the new number, with request start after confirmation. For the other, fail that same post-receipt read. Use controlled browser responses or prepared evidence for these trials. Keep their results identified as split-result exercises.

Observe whether the reviewer reports **receipt confirmed, ticket missing from this queue read** in the first case and **receipt confirmed, kitchen visibility unknown** in the second. In the first case they should confirm the All filter and application origin and reconcile the same order using another current All read. In the second they should recover access or connectivity and repeat the read. In both cases observe whether they preserve previously verified evidence, keep full resumption unconfirmed and avoid sending another checkout for the same meal.

Run the prepared browser trials by title, `omitted receipt` and `failed All`, in
`operations-resumption.spec.ts`. Give the reviewer the handoff and current guest progress, the
receipt number and the recorded All result. Ask for their resumption decision and next action
before showing the answer or the successful repeat.

## 4. Run two storage-loss cases

**FR-08 · SC-04.** Use two independent local review installations and original Preparing tickets. For each, complete steps 1–2 of [the interrupted shift](#3-run-an-interrupted-shift), keep the original data and exact path, and stop the app. Use the same origin throughout that case.

1. In the first run, start with `MESA_DB_PATH` pointing to a file that does not exist in a separate directory. In the second, start with the path pointing to a separately created zero-byte file. Keep both original data directories untouched.
2. Run `npm run db:status` against each bad path and observe its operator diagnostic. Verify ordering unavailable, zero reported acceptances and an unavailable staff queue. In the pending guest browser check the outcome and, separately, safely retry using the original attempt. Verify the same pending selection and unavailable result. Open the original retained link and verify unavailable updates. Verify ordinary startup and a repeat `npm run db:init` neither create a replacement file at the missing path nor seed the empty file.
3. Observe whether the operator can choose to reattach the original storage using the diagnostic. Stop the process, restore its original path and restart the service. Verify the same ticket through steps 4–7 of [the interrupted shift](#3-run-an-interrupted-shift), completing it once and checking a distinct new order before confirming resumption. Record each run separately.

## 5. Verify actual Railway HTTPS, restart and redeploy

**FR-05, FR-07, FR-09 · SC-05, SC-06.** This section requires a Railway account with permission to deploy, attach a volume, configure networking and service variables, use Railway SSH with a registered key and perform deployment actions. Use a disposable review environment. Local exercises require none of those account permissions.

1. Deploy the implementation revision with the repository Dockerfile as a single application service with one instance in one region. The Dockerfile pins Node.js 24.18.0, installs using the lockfile and builds with `npm run build`. Set the Start Command to `npm start`. Attach one persistent volume at `/data`, select `MESA_DB_PATH=/data/mesa.sqlite`, and configure `MESA_HOST=0.0.0.0` with the assigned `PORT`. Generate a Railway public domain and set `MESA_PUBLIC_ORIGIN` to its HTTPS origin. Leave the Railway Healthcheck Path unset so the diagnostic listener can start before initial provisioning. Restaurant data operations happen in the deployed container with the mounted volume. [Railway volume availability](https://docs.railway.com/volumes) · [Railway public networking](https://docs.railway.com/networking/public-networking) · [Railway healthchecks](https://docs.railway.com/deployments/healthchecks)
2. Open `railway ssh` to that running service. Verify the configured volume against the container mount table, for example `findmnt -T /data` when available or the `/data` entry in `/proc/self/mountinfo`. Generate or retrieve the two disposable passwords privately and use a shell with echo disabled for password input. For example, in a Bash session on the container, run the following and enter each value when prompted. [Railway SSH](https://docs.railway.com/cli/ssh)

   ```sh
   (
     set -e
     IFS= read -rs -p 'Luis password: ' MESA_LUIS_PASSWORD
     printf '\n'
     IFS= read -rs -p 'Elena password: ' MESA_ELENA_PASSWORD
     printf '\n'
     export MESA_LUIS_PASSWORD MESA_ELENA_PASSWORD
     npm run db:init -- --new
   )
   ```

   In the active deployment, pair the dashboard's attached volume with container mount evidence and the canonical SQLite path and schema status reported by `npm run db:status`. Record the build revision, environment, service, volume identity and mount path. Check the mount and database again after each interruption. A service setting alone does not establish where SQLite ran.
3. From an external browser open the menu and staff sign-in over HTTPS. Verify sign-in and an authorized fulfillment action through that origin, then sign out. Verify the staff cookie is host-only with Secure, HttpOnly and SameSite=Strict, and that the staff request carries it over HTTPS. Record cookie attributes without values. Check both employees in separate profiles. Verify signed-out access cannot read the protected queue. [Staff session contract](../002-staff-fulfillment/contracts/fulfillment.md#session-and-request-boundary)
4. Run [the interrupted shift](#3-run-an-interrupted-shift) using Railway's **Restart** action for the active deployment. Prepare a new pair of test orders and run it again using **Redeploy** for the selected revision with the same attached volume. A separate test order in step 3 can serve the HTTPS check. Keep both interruption cases during service hours and retain the same configured public origin so previously issued private links still work. [Railway deployment actions](https://docs.railway.com/deployments/reference)
5. Time each exercise from the observed interruption through the last required evidence of resumption in step 7. Use one observer’s clock for elapsed time. Record when the operator requested the action and when a current service probe first observed interruption, or use a platform interruption event on a shared time basis. A redeploy may build before it interrupts traffic. Record the receipt time, start and result of the post-confirmation All read, and times of original fulfillment and link observations. Compute elapsed time once all required checks succeed and the interruption time is known. If the interruption boundary was missed, record the timing as unverified. If a required check remains incomplete, report resumption unconfirmed and its elapsed time unknown. Compare only the routine restart with the proposed five-minute target. Record the redeploy interval on its own.

Before **each** interruption, prepare a committed rejected attempt for Ordering T036 if sharing
that verification. For Tracking T019 prepare original links already in Collected and Cancelled,
plus the active original ticket for the shift drill. Use the separate-device and log procedures
in [Tracking quickstart §4](../003-private-tracking/quickstart.md#4-observe-the-deployed-service--railway-and-q-tracking).
Keep the two hosted drills and their prepared orders separate.

## 6. Capture review evidence

Use `npm test` for planned time, no-create SQLite opening, initialization/repeat, concurrency and session/route checks. Use `npm run test:e2e` for the browser flows and controlled response variants. Exercise missing, zero-byte and incompatible storage in file-backed tests. Browser and hosted observations establish their own claims.

Give the unaided reviewer only the setup instructions, operation commands and operator walkthrough. Observe what they infer and what they do before giving help. Record any hesitation, wrong action or assistance at staff access and the healthy empty queue, the setter confirmation and basket correction, scheduled closure and outage, both storage diagnostics and reattachment, the original ticket and link reconciliation, and the two split results. Repeat observable queue warnings, correction and recovery steps with keyboard and screen-reader use. Record the result of each observed attempt.

For each row record build/revision, environment, observed settings, restaurant-local date and time, evidence, and what remains unverified. For shift cases record the interruption type, timestamps, original and new order numbers, field comparison, each fulfillment and tracking observation, guest receipt time, All request start and response, and the resumption decision. Preserve full links and secrets only in the isolated test context. Use evidence from the corresponding environment for each claim.

| Review case | Status at planning |
| --- | --- |
| Local default and nondefault setup, empty restart, repeat, availability and both storage cases | Planned |
| Original-ticket and distinct-checkout recovery, including both split results | Planned |
| External HTTPS, staff sessions and SQLite on the attached Railway volume | Unverified |
| Controlled Railway Restart through verified resumption | Unmeasured. Proposed target ≤5 minutes |
| Railway Redeploy through verified resumption | Unmeasured |
| Unaided, keyboard and screen-reader walkthrough observations | Planned |
