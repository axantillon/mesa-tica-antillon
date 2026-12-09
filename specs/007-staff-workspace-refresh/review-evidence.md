# Staff workspace refresh evidence

## Scope and captures

The baseline was `6e818ea`, which includes the merged guest order-status refresh. Spec Kit resolved `specs/007-staff-workspace-refresh` on branch `007-staff-workspace-refresh` using the feature-directory override with persistence disabled. The pass has no separate checklist directory.

Production builds ran locally against isolated SQLite data with Chromium. The paired screenshots use 390 × 844 and 1440 × 1000 CSS px. The baseline included guest navigation on staff routes, put timestamps ahead of the distinguishing meal details, and already returned to the prior filter and row. The refreshed route has a staff header, a labeled filter with visible selection, and aligned pickup numbers, written status badges, and quantities. The ticket places the accepted meal and permitted fulfillment action ahead of the latest-first history.

The captures are in this chat’s local visualizations folder under `staff-workspace/`.

| Capture | Filenames |
|---|---|
| Sign-in comparison | `{before,after}-{phone,desktop}-sign-in.png` |
| Similar Ready orders | `{before,after}-{phone,desktop}-ready-queue.png` |
| Ready ticket | `{before,after}-{phone,desktop}-ready-ticket.png` |
| Cancellation and stale ticket | `after-{phone,desktop}-{cancellation,stale-ticket}.png` |
| Before and after reconciling the lost collection reply | `after-{phone,desktop}-{uncertain-collection,recorded-collection}.png` |

## Component choices

The installed UI SDK version is `0.1.0-beta.24`. An isolated Chromium probe at 390 CSS px rendered both candidate controls. Select showed its selected value, opened a labeled popup, accepted a pointer selection, and returned focus to its trigger on Escape. Alert Dialog gave the reason field initial focus and returned focus to its trigger on Escape.

- Sign-in and cancellation use UI SDK Field for control names and validation state. Cancellation uses its field-aware Textarea and FieldError. The browser connected a blank-reason error to the textarea as its accessible description. The sign-in test submitted invalid credentials with Enter, showed the error, cleared the password, and reached the queue on a valid submission.
- The queue keeps the native Select control for its seven fixed values. Its closed state already shows the selection, and the browser supplies the platform picker and keyboard behavior. The same element now keeps focus when its selection changes and the filtered queue refreshes.
- Cancellation keeps the existing native modal for browser top-layer modality and the reason-entry workflow. The dialog is owned by the currently authorized ticket, which already binds the draft and original revision and controls when confirmation is available. Keep order and Escape dismiss the dialog and preserve its draft. The ticket returns focus to Cancel order when it remains available, or to the ticket heading if it has become unavailable.

## Observed workflows

| Scenario | Browser and record observations |
|---|---|
| Similar meals and collection | Order 001 held 2 Chicken casados and 1 Iced tea. Order 002 held 1 Chicken casado and 2 Iced teas. The queue links exposed the meal quantities as accessible descriptions. Opening order 002 with Enter focused its heading. Returning focused its row. After matching 001 and simulating handoff, Mark Collected added one Luis entry to 001. Its guest tracking view moved from Ready to Collected. Order 002 and its history remained intact. Returning kept Ready selected, announced that the opened ticket had left, and moved focus and scroll to the nearby row. The pickup-number check follows the [Uber Eats merchant handoff guidance](https://merchants.ubereats.com/au/en/academy/delivery/). |
| Last-known Ready | A failed read left Ready explicitly labeled as last known, with the previous time in history. The visible guidance said to hold the meal if handoff was pending and to check again. A successful read showed the coworker’s cancellation and removed the collection control. |
| Uncertain collection versus recorded change | Dropping a response after the change committed showed “Check whether collection was recorded” and disabled both changes. The history check resolved to Collected with Luis and the recorded time. When a change had yet to arrive, the equivalent check said it had yet to appear and required a fresh choice. Reconciliation used reads and left the write count at one. The history also distinguished Luis’s Ready action from a coworker’s Ready action with the same status. |
| Cancellation | The prompt named the order and said the guest’s tracking page would show Cancelled and the submitted reason. Escape returned focus and retained the draft. A failed read disabled confirmation while preserving the text. An intervening coworker change preserved the original revision on the open choice and returned a conflict. A fresh confirmation recorded a single cancellation, and the guest view displayed the confirmed reason. The draft stayed out of expired or switched employee sessions. |

## Automated verification

Lint, typecheck, the production build, and all 35 Node tests passed. All 84 repository Playwright cases and four temporary Chromium evidence checks passed. The browser checks included keyboard navigation, accessible names and descriptions, Escape dismissal, draft retention, stale action gating, and integrated checkout through guest tracking at Ready and Collected. Separate checks at 320 CSS px with 125% root font size found no axe violations or horizontal overflow on sign-in, queue, ticket or modal.

## Remaining verification

Observe employees matching and handing off meals unaided, including how they interpret the uncertain and recorded states. Repeat with a live screen reader to check announcement timing, on a physical phone or tablet to check the platform picker and modal, and against the hosted installation. The local browser exercises simulated handoff.
