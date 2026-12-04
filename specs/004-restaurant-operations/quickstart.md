# Verify restaurant setup and shift operation

These are planned implementation-review exercises. The commands and browser paths become runnable with the app. Use Node.js 24, npm, a writable local directory, a private editor or password manager, and independent browser profiles for the guest and two employees. Run from the project root. For order exercises use isolated data and the posted hours. Use a controlled server clock only in local tests. Use the actual restaurant clock and real requests on Railway.

## 1. Open the restaurant

### Fresh checkout and empty restart · FR-01, FR-02 · SC-01

Start in a fresh checkout with the local defaults and no Mesa Tica settings in the shell. Run `npm ci`. The first setup only needs locally generated passwords. The following planned setup commands use a private file to retain them before the database is created.

```sh
mesa_profile=default
(
  set -eu
  umask 077
  mkdir -p ".local/$mesa_profile"
  set -C
  {
    printf 'export MESA_LUIS_PASSWORD=%s\n' "$(node -p "require('node:crypto').randomBytes(24).toString('hex')")"
    printf 'export MESA_ELENA_PASSWORD=%s\n' "$(node -p "require('node:crypto').randomBytes(24).toString('hex')")"
  } > ".local/$mesa_profile/staff.env"
  . ".local/$mesa_profile/staff.env"
  mesa_installation_id=$(npm run --silent db:init -- --new)
  printf 'export MESA_INSTALLATION_ID=%s\n' "$mesa_installation_id" > ".local/$mesa_profile/runtime.env"
)
```

After setup succeeds, load the runtime file and start the app.

```sh
. ".local/$mesa_profile/runtime.env"
npm run db:status
npm run dev
```

From another terminal, source the same runtime file before running database commands or starting the app. Open the menu at `http://127.0.0.1:3000/` and staff sign-in at `http://127.0.0.1:3000/staff`. Obtain the separate `luis` and `elena` passwords from `.local/default/staff.env` using a private editor. Keep the file readable only by its owner and keep it out of review captures. [Command and settings contract](contracts/operations.md#setup-and-runtime)

1. Compare the English public menu row by row with the supplied identity, pickup instructions, demo contact label, categories and order, descriptions, whole-colón prices and all nine flags. Fish casado remains visible and unavailable. Match the restaurant-local 10:00 AM–9:00 PM schedule. [Supplied restaurant and menu](../../context/restaurant-and-menu.md)
2. Sign in with each account separately and sign out. Before placing any order, stop the process and start it again with the same runtime file and data. Verify the menu still matches and both passwords still work. Initiate a current All read. Verify its successful check time and zero rows. Record what the reviewer uses to identify a healthy result.
3. If first setup was interrupted before recording its UUID, inspect the deliberately chosen new path with `npm run db:status -- --inspect-new`. Save the UUID only after confirming it belongs to that bootstrap. If first setup failed before a complete installation existed, preserve the failed file for diagnosis and use a new unused path for another first setup. For an established installation, restore the expected storage as in [the storage drill](#4-run-two-storage-loss-cases).

### Nondefault configuration and populated repeat · FR-01, FR-02, FR-05 · SC-01, SC-05

Stop the default process. In a separate shell with no default installation ID loaded, set these values, run the first-setup block with `mesa_profile=alternate`, and start the app with those settings. In each new terminal, apply these exports before sourcing `.local/alternate/runtime.env`.

```sh
export MESA_HOST=localhost
export PORT=3101
export MESA_PUBLIC_ORIGIN=http://localhost:3101
export MESA_DB_PATH="$PWD/.local/alternate/data/mesa.sqlite"
```

1. Open the menu and staff sign-in at the configured origin and verify the diagnostic reports the chosen database path. During open hours accept one Chicken casado from this origin. Record the accepted number, time, meal, total and checkout result. Keep the confirmation and its original private link in the guest profile. Sign in over local HTTP as Luis and move it to Preparing. Sign out. Sign in as Elena, mark it Ready and sign out. Verify each change, employee and restaurant-local time.
2. Set Chicken casado sold out with the command below. Record restaurant settings, all menu flags, accounts, ticket, current All count, and attributed history. Run `npm run db:init` against the same alternate path and expected ID with the bootstrap passwords absent. It should confirm that setup is already complete. Restart with these same settings.
3. Verify both existing passwords, two identities, nine distinct dish entries with the current flags, the same restaurant settings and the same All tickets. Recover the original result through the saved confirmation, reopen the same private link, and compare the exact ticket and history. Check the account and dish counts with the planned file-backed validation to detect any hidden duplicate. Record any step where the reviewer needs assistance.

## 2. Change availability

**FR-03, FR-04 · SC-02.** Use a separate initialized review installation during open hours. Accept one Chicken casado at ₡4,500. In another browser review one Chicken casado and one Iced tea for ₡5,500 and leave the review open.

1. Run `npm run menu:availability -- chicken-casado sold-out` twice. Record the named dish and resulting state from both runs. Load a fresh menu and verify the chicken remains visible at ₡4,500, Add is unavailable and the other dishes keep their flags.
2. Submit the previously reviewed basket. Verify the correction names Chicken casado and both original quantities remain editable. Verify zero additional tickets. Preserve the attempted request privately in the test harness for the later retry. Use the existing kitchen detail to match the first ticket's number, accepted chicken, quantity, price, total, status and history. Advance it through normal fulfillment.
3. Restart with the same data. Verify a fresh menu still shows the chicken sold out. Run `npm run menu:availability -- chicken-casado available` twice and verify the name and available state both times. Check the next menu allows adding chicken and the setter created zero tickets.
4. Replay the same valid original checkout request in the controlled browser test after availability returns. Verify the original correction and zero new tickets. Deliberately review and submit a fresh basket with chicken. Verify a current All read contains one new Received ticket. Try the availability action without operator shell access from guest, tracking and ordinary staff contexts and check that the stored flag and tickets remain the same. [Availability contract](contracts/operations.md#change-availability)

## 3. Run an interrupted shift

**FR-06, FR-07 · SC-03.** Use the following sequence for each controlled interruption. Use a different original and new order in every run.

1. **Identify the service window.** Read the displayed local schedule and use `npm run db:status` when available to compare the current time in America/Costa_Rica. In local clock tests verify opening at 10:00 AM and scheduled closure at 9:00 PM, including a basket left open across closing. Verify existing work remains actionable, a normal basket stays editable and the menu is browsable. With a valid no-opening schedule, verify the labeled demo contact and absence of a reopening time. Recover an accepted attempt after closing. Verify any distinct new acceptance during open hours.
2. **Prepare evidence of work already accepted.** Submit a two-item order from a guest browser. In the review harness let checkout commit and retain its acceptance privately for comparison, then withhold the response only from that browser so its saved attempt remains pending. For hosted review, intercept only that test browser's response after the real request completes. Use the normal deployed app for all server behavior. In a staff profile mark the accepted ticket Preparing. In a separate guest profile open its retained private link and verify current Preparing with wait guidance. Record the number, local submission time, line names, quantities, unit prices, subtotals, total and complete history, including the Preparing employee and time. Leave a staff queue loaded with its last successful check time.
3. **Interrupt service during open hours.** Record the operation and the time it interrupts serving. During a controlled local stop, compare the already loaded staff queue and a first-load staff view. Verify stale rows with their last successful time, and initial failure respectively. Apply the ordering check. An operator-confirmed stop or authoritative unavailability supports an outage result. Separately give the reviewer an inconclusive client read with no corroborating outage and observe which current check they repeat. A pending browser retains its original attempt. When exercising a brief hosted interruption, record whether each failure was actually observed. [Operator check](contracts/operations.md#check-ordering-and-resume-a-shift)
4. **Reconcile the original ticket.** Restore the process with its original durable data. Open current staff detail and match every recorded field and history event from step 2. In the still-pending guest browser use Check order, or Retry safely with the original saved attempt. Compare its confirmed number and exact private link with the original test receipt. Count one matching ticket in a fresh All read. Independently reopen the retained link and confirm Preparing with wait guidance.
5. **Finish the ticket and follow it as the guest.** Mark Ready and obtain a current read on the original link with pickup and payment instructions. Simulate handoff, then mark Collected and check the same link again for Collected with no collection or payment prompt. Verify exactly one Ready and one Collected event, each attributed to the correct employee and restaurant-local time. Inspect the guest view and guest response for absence of staff identities and internal history.
6. **Verify the next order.** During open hours deliberately submit a distinct valid order. Record when its new receipt renders. Leave it Received. After the receipt renders, have staff switch to All from another queue filter to initiate a new read. Use browser request timing to confirm that the request started after receipt and returned a current authorized All response. Verify the new number appears once as Received and the original number is still Collected.
7. **Decide whether the shift resumed.** Record the original checkout recovery, staff completion, guest progress and distinct kitchen receipt independently. Confirm full resumption only when all succeed. If a staff change is uncertain, open current detail and history to reconcile it before choosing another action. If a link still shows stale progress, recover a current read of that same link and retain the confirmed staff result.

### Exercise the two split results

In two independent trials, give the reviewer the verified handoff and current guest tracking evidence plus the distinct guest receipt. For one, present a complete authorized All response omitting the new number, with request start after confirmation. For the other, fail that same post-receipt read. Use controlled browser responses or prepared evidence for these trials. Keep their results identified as split-result exercises.

Observe whether the reviewer reports **receipt confirmed, ticket missing from this queue read** in the first case and **receipt confirmed, kitchen visibility unknown** in the second. In the first case they should confirm the filter and installation and reconcile the same order using another current All read. In the second they should recover access or connectivity and repeat the read. In both cases observe whether they preserve previously verified evidence, keep full resumption unconfirmed and avoid sending another checkout for the same meal.

## 4. Run two storage-loss cases

**FR-08 · SC-04.** Use two independent local review installations and original Preparing tickets. For each, complete steps 1–2 of [the interrupted shift](#3-run-an-interrupted-shift), keep the original data and exact path, and stop the app. Use the same origin and pinned installation ID throughout that case.

1. In the first run, start with `MESA_DB_PATH` pointing to a file that does not exist in a separate directory. In the second, start with the path pointing to a separately created zero-byte file. Keep both original data directories untouched.
2. Run `npm run db:status` against each bad path and observe its operator diagnostic. Verify ordering unavailable, zero reported acceptances and an unavailable staff queue. In the pending guest browser check the outcome and, separately, safely retry using the original attempt. Verify the same pending selection and unavailable result. Open the original retained link and verify unavailable updates. Verify ordinary startup and a repeat `npm run db:init` neither create a replacement file at the missing path nor seed the empty file.
3. Observe whether the operator can choose to reattach the original storage using the diagnostic. Stop the process, restore its original path and restart with the same expected ID. Verify the same ticket through steps 4–7 of [the interrupted shift](#3-run-an-interrupted-shift), completing it once and checking a distinct new order before confirming resumption. Record each run separately.

## 5. Verify actual Railway HTTPS, restart and redeploy

**FR-05, FR-07, FR-09 · SC-05, SC-06.** This section requires a Railway account with permission to deploy, attach a volume, configure networking and service variables, use Railway SSH with a registered key and perform deployment actions. Use a disposable review environment. Local exercises require none of those account permissions.

1. Deploy the implementation revision as a single application service with one instance. Pin Node.js 24 as in the local build, install using the lockfile and build with `npm run build`. Set the Start Command to `npm start`. Attach one persistent volume at `/data`, select `MESA_DB_PATH=/data/mesa.sqlite`, and configure `MESA_HOST=0.0.0.0` with the assigned `PORT`. Generate a Railway public domain and set `MESA_PUBLIC_ORIGIN` to its HTTPS origin. Leave the Railway Healthcheck Path unset so the diagnostic listener can start before initial provisioning. Restaurant data operations happen in the deployed container with the mounted volume. [Railway volume availability](https://docs.railway.com/volumes) · [Railway public networking](https://docs.railway.com/networking/public-networking) · [Railway healthchecks](https://docs.railway.com/deployments/healthchecks)
2. Open `railway ssh` to that running service. Verify the configured volume against the container mount table, for example `findmnt -T /data` when available or the `/data` entry in `/proc/self/mountinfo`. Generate or retrieve the two disposable passwords privately and use a shell with echo disabled for password input. For example, in a Bash session on the container, run the following and enter each value when prompted. Save the resulting UUID in the service's `MESA_INSTALLATION_ID` variable and apply it. [Railway SSH](https://docs.railway.com/cli/ssh)

   ```sh
   (
     set -e
     IFS= read -rs -p 'Luis password: ' MESA_LUIS_PASSWORD
     printf '\n'
     IFS= read -rs -p 'Elena password: ' MESA_ELENA_PASSWORD
     printf '\n'
     export MESA_LUIS_PASSWORD MESA_ELENA_PASSWORD
     npm run --silent db:init -- --new
   )
   ```

   In the active deployment, pair the dashboard's attached volume with container mount evidence and the canonical SQLite path and matched identity reported by `npm run db:status`. Record the build revision, environment, service, volume identity and mount path. Check the mount and database again after each interruption. A service setting alone does not establish where SQLite ran.
3. From an external browser open the menu and staff sign-in over HTTPS. Verify sign-in and an authorized fulfillment action through that origin, then sign out. Verify the staff cookie is host-only with Secure, HttpOnly and SameSite=Strict, and that the staff request carries it over HTTPS. Record cookie attributes without values. Check both employees in separate profiles. Verify signed-out access cannot read the protected queue. [Staff session contract](../002-staff-fulfillment/contracts/fulfillment.md#session-and-request-boundary)
4. Run [the interrupted shift](#3-run-an-interrupted-shift) using Railway's **Restart** action for the active deployment. Prepare a new pair of test orders and run it again using **Redeploy** for the selected revision with the same attached volume. A separate test order in step 3 can serve the HTTPS check. Keep both interruption cases during service hours and retain the same configured public origin so previously issued private links still work. [Railway deployment actions](https://docs.railway.com/deployments/reference)
5. Time each exercise from the observed interruption through the last required evidence of resumption in step 7. Record both the control action time and the first observed loss of service using a timed current service read or platform event marking the actual interruption. A redeploy may build before it interrupts traffic. Record the receipt time, start and result of the post-confirmation All read, and times of original fulfillment and link observations. Compute elapsed time once all required checks succeed and the interruption time is known. If the interruption boundary was missed, record the timing as unverified. If a required check remains incomplete, report resumption unconfirmed and its elapsed time unknown. Compare only the routine restart with the proposed five-minute target. Record the redeploy interval on its own.

## 6. Capture review evidence

Use `npm test` for planned time, no-create SQLite opening, initialization/repeat, concurrency and session/route checks. Use `npm run test:e2e` for the browser flows and controlled response variants. Exercise a different initialized database against the pinned ID in a file-backed test, along with missing, zero-byte and incompatible storage. Include both orderings of a concurrent setter and checkout. Browser and hosted observations establish their own claims.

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
