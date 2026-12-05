# Restaurant operations review evidence

## Environment and checks

Review date December 4, 2026 (America/Costa_Rica). Build is the revision containing this record,
based on Private Tracking `4d04e89`. The local review used Node 24.18.0, Next.js 16.5.0,
macOS arm64 and headless Chromium. Each browser drill used an isolated SQLite installation,
loopback HTTP, and independent staff and guest profiles. Except for the README and container
smoke checks, order times come from the controlled restaurant clock. Repeated pickup numbers
in different rows of this record belong to separate installations. Only pickup numbers and
link equality are retained here.

| Check | Result |
| --- | --- |
| `SPECIFY_FEATURE_DIRECTORY=specs/004-restaurant-operations .specify/scripts/bash/check-prerequisites.sh --json --require-tasks --include-tasks` | Resolved to the requested absolute feature directory. The requirements checklist passed 16 of 16. |
| `npm ci`, `npm run db:init -- --new`, `npm run db:status`, `npm run dev` | Passed in a disposable copy with the lockfile and default listener. Both employee sign-ins yielded current zero-row All reads at 6:55:29 PM, then 6:55:30 PM after restart. Both sign-outs returned 204 and subsequent protected reads returned 401. |
| `npm run lint`, `npm run typecheck`, `npm run build` | Passed. |
| `npm test` | 35 passed. Includes installed setup, availability, checkout and staff writer contention, route contracts, tracking, and the 100-attempt Ordering and 100-pair Staff samples. |
| `npm run test:e2e` | 80 passed, zero skipped, including seven Operations browser cases and all inherited handoff cases. |
| Local Linux container build and smoke | Built the Dockerfile with Node 24.18.0 and locked dependencies. With a test mount at `/data`, ordinary startup served a menu 503 before setup and 200 with nine dishes afterward. First hosted-mode setup required the paired private inputs. Status reported schema 1 at `/data/mesa.sqlite`, followed by successful repeat setup and a setter confirmation. Without the mount, status reported it missing. A path outside `/data` and a file symlink resolving outside it were rejected. |

Chromium needed execution outside the macOS command sandbox for process registration. Next.js dev
also needed access to macOS file watching for the default README run.

## Installation and availability

- **Installed storage and accounts (T001–T008).** The schema, seeded settings, nine ordered
  dishes, hours and two enabled employee IDs matched the supplied configuration. Tests verified
  distinct salted verifiers, owner-only reusable sign-in file, absence of plaintext in SQLite,
  and no preexisting guest work. Node 24 opened existing files with URI no-create mode, foreign
  keys, a bounded writer wait, full synchronous writes and the rollback journal alongside the
  database. Missing, empty and incompatible paths failed repeat validation and stayed absent or
  unchanged. A pre-commit seed failure remained uninitialized. Suppressing the successful
  post-commit reply still left a complete installation with the original sign-ins.
- **Default browser walkthrough (T010 automated portion).** The rendered menu matched the
  supplied identity, pickup and payment note, labeled demo contact, hours, category and dish
  order, descriptions, prices and flags. Fish casado remained visible with Add disabled. Both
  accounts signed in and out on either side of a restart. All rendered zero rows with a current
  12:01 PM check after restart.
- **Alternate browser walkthrough (T011 automated portion).** At `http://localhost:3101`,
  status identified the alternate absolute path and schema 1. Both credentials matched the default
  installation and the same ignored access file. The alternate directory held SQLite only. Browser
  sign-in used the configured origin and a host-only local cookie policy. The alternate Chicken
  casado **001** for ₡4,500 was Received at 12:01 PM, Preparing under Luis at 12:02 PM, and Ready
  under Elena at 12:03 PM. After the setter sold out chicken, repeat setup left the SQLite bytes
  and credentials unchanged. After restart both employees authenticated again. A current All and
  detail at 12:04 PM matched the ticket and complete history. Two accounts and nine dish rows,
  their flags, settings and saved decision matched. The reopened receipt and standalone link
  showed Ready, with the exact original link preserved.
- **Availability (T012–T014 automated portion).** Both desired states confirmed the named
  dish twice, including retry after a suppressed success. Invalid dish and state and a blocked
  write gave a nonzero exit with guidance. In separate connections with the same lunch and open
  clock, checkout first recorded one accepted ₡10,000 ticket, then the menu showed chicken sold
  out. Setter first recorded sold out, followed by a checkout correction with zero tickets.
  In the browser case at controlled noon, accepted ticket **001** kept its Chicken casado and ₡4,500 total and
  reached Collected. The saved chicken-and-tea review returned the named correction at ₡5,500,
  with its two quantities editable and no extra ticket. The sold-out flag survived restart.
  Twice setting available restored Add. The original checkout request still returned its
  recorded correction. Deliberate fresh checkout **002** was Received exactly once in All.
  Guest, tracking and staff profiles had no availability control and POST to the menu returned
  405 in all three. The observed flags and order records stayed intact.

## Ordering decisions and recovery

| Decision | Local observation |
| --- | --- |
| Scheduled closure | A controlled 10:00 AM opens and 9:00 PM closes in Costa Rica. The review left open across closing returned a recorded closure with zero tickets. The menu remained browsable and the basket editable. Accepted recovery and existing fulfillment worked after close. A valid empty schedule showed the labeled demo contact and no next opening. |
| Confirmed open-hours unavailability | The 12:02 PM process stop was operator-confirmed and a new service request failed to connect. The reachable missing- and empty-file listeners returned a menu 503 during the controlled open-hours window. A separate first authorized staff read showed failure with no successful check timestamp. An already loaded All kept the Preparing row and its prior 12:01 PM check with a stale warning. |
| Verified ordering | In each of the three recovery drills below, the guest saw a distinct receipt before the switch from Received to All. The fresh successful All response contained the new number once as Received and showed the original as Collected. |
| Inconclusive | A failed client read on its own leaves service availability unconfirmed. The controlled failed-read trial retained the confirmed receipt and unknown kitchen visibility. A current menu or the operator diagnostic can establish the applicable schedule. If neither is available, report schedule uncertainty and repeat the current check when one becomes reachable. |

### Original ticket and distinct checkout

See [resumption browser cases](../../tests/e2e/operations-resumption.spec.ts). Each drill
started with its own installed file and a real checkout of two Chicken casados at ₡4,500 each
(₡9,000) and one Iced tea at ₡1,000 (₡1,000), totaling ₡10,000. The real checkout committed
before its response was withheld from the originating browser. Its pending basket and the
comparison receipt were retained privately. Each original was **001**, submitted at 12:00 PM.
The 12:01 PM Preparing event was attributed to Luis. After recovery the detail at 12:03 PM
matched the original pickup number, submission instant, accepted lines, amounts, Preparing
revision and complete history. Check order provided the saved receipt with exactly the same
private link. A new authorized All read contained one original ticket.

| Local drill | Interruption or storage result at 12:02 PM | Original fulfillment and guest link | Distinct checkout and latest All |
| --- | --- | --- | --- |
| Process restart | Listener stopped. A new service request failed and the open All showed its last successful check. Restarted at the same origin with the original file. | Preparing link reads at 12:01 and 12:03 PM, Ready with pickup and payment guidance at 12:04 PM after Luis's update, and Collected at 12:05 PM after Elena's scripted handoff and update. Each change appeared once in attributed history. The same link omitted staff data and ended collection and payment prompts. | Receipt **002** rendered at 12:06 PM. A new All request and 200 response followed at 12:07 PM. **002** appeared once as Received and **001** stayed Collected. Both resumption observations passed. |
| Missing SQLite path | Status and repeat setup failed with a missing-file diagnostic. The application reported menu, queue, checkout outcome, safe retry and tracking unavailable. The bad path remained absent. The original basket stayed pending until the intact file was reattached. | The original **001** and its unchanged link reconciled at 12:03 PM. Luis recorded Ready at 12:04 PM. Elena recorded one Collected event at 12:05 PM. The original link matched each of the four current checks above, including Preparing with wait guidance before and after. | Receipt **002** rendered at 12:06 PM. At 12:07 PM the new All returned 200 with **002** once as Received and **001** Collected. Both resumption observations passed in this case. |
| Separate zero-byte SQLite path | Status and repeat setup reported empty/uninitialized data. Menu, queue, checkout outcome, safe retry and tracking returned unavailable. The file stayed at zero bytes. The original basket stayed pending until the intact file was reattached. | The original **001** and its unchanged link reconciled at 12:03 PM. Luis recorded Ready at 12:04 PM. Elena recorded one Collected event at 12:05 PM. The original link matched each of the four current checks above, including Preparing with wait guidance before and after. | Receipt **002** rendered at 12:06 PM. At 12:07 PM the new All returned 200 with **002** once as Received and **001** Collected. Both resumption observations passed in this case. |

No authoritative acceptance could be established while either bad path was in use. Reattaching
the original storage recovered the already committed decision. The times above are controlled
test observations. The proposed five-minute Railway Restart target remains unmeasured.

### Controlled split results

These had independent installations. In each, original **001** reached Collected at 12:05 PM
under Elena, with current Collected progress on the unchanged link. Distinct receipt **002**
rendered at 12:06 PM. The following results came from separate, post-receipt All reads at
12:07 PM. Full resumption remained unconfirmed at each split read.

| Controlled response | Observed result | Reconciliation |
| --- | --- | --- |
| Complete authorized 200 with **002** omitted | Receipt confirmed. Ticket missing from this read. Original **001** remained Collected. | Checked All and the same origin. A subsequent current All showed **002** Received. Two stored orders remained. |
| 503 | Receipt confirmed. Kitchen visibility unknown. | Restored the queue response and retried for **002**. A current All showed **002** Received. Two stored orders remained. |

## Outstanding observations

| Task | Evidence still needed |
| --- | --- |
| T010, T011, T014 and T021 | Observe an unaided reviewer at setup and staff access, the healthy empty queue, populated repeat, setter interpretation and correction, and both storage diagnoses and choices to reattach. Record initial answers and assistance. |
| T020 and T026 | Use [the split trials and operator procedure](quickstart.md#exercise-the-two-split-results) with a reviewer. Observe their decisions before prompting, including closure, outage and uncertainty. Automated coverage exercised keyboard activation of Place order, Check order and Retry safely, focus on the correction, and status markup. Observe a person using keyboard and screen reader, including the wording and timing of announcements. |
| T022–T023 | The [Railway configuration and operator procedure](quickstart.md#5-verify-actual-railway-https-restart-and-redeploy) are ready for an authorized operator. Record the real build, environment, single service/instance, public HTTPS, attached volume identity, runtime mount, canonical SQLite path and schema. Use separate employee profiles to capture cookie attributes only, protected fulfillment and denied signed-out access. An authorized Railway review service and runtime shell were unavailable in this pass. |
| T024–T025 | Execute independent actual Railway Restart and Redeploy drills on the original mounted volume. Use separate order pairs and retain the old and new verification separately for each. Record action request and build times, observed serving interruption or qualifying platform event, actual failures, original recovery and handoff, and the latest required observation. Restart duration and redeploy duration remain unknown. |
| Ordering T035–T036, T038–T039 | [Ordering handoff and worksheets](../001-guest-pickup-ordering/review-evidence.md). Authorized Railway interruption, accepted and rejected attempt recovery, fixed paths/logs, hosted workload and participant checks remain open. |
| Staff T025 physical portion and T027–T031 | [Staff handoff and worksheets](../002-staff-fulfillment/review-evidence.md). Physical handoff/device, participant accessibility, Railway persistence and queue timing remain open. |
| Tracking T017 physical portion and T018–T022 | [Tracking handoff and worksheets](../003-private-tracking/review-evidence.md). Physical second phone, live HTTPS/log/privacy and volume, workload timing and participant checks remain open. |
