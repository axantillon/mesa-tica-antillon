# Guest order status refresh evidence

## Baseline and captures

The baseline was the merged guest ordering refresh at `d7ff035`. Both passes used production builds, Chromium, isolated local SQLite data, and the restaurant clock set to December 4, 2026 in Costa Rica. The viewports were 390 × 844 and 1440 × 1000 CSS px. The baseline confirmation put meal details before progress and tracking. The pending screen separated each explanation from its action and placed the actions below the meal. Tracking showed the current state and guidance, with the status smaller than the section title.

The local captures are in this chat’s visualizations folder under `guest-order-status`. The comparison pairs use `{before,after}-{phone,desktop}-{confirmed,pending,ready}.png`. The additional captures use `after-{phone,desktop}-{checking,stale-ready,collected,cancelled}.png`. The fixture checks found no horizontal overflow at either capture width.

## Observed decisions

Each row records what was visible at the top of the refreshed screen and checked against the local fixture.

| Scenario | What happened | How current is it? | What can the guest do? |
|---|---|---|---|
| Confirmed | Mesa Tica accepted order 001. The receipt shows two Chicken casados and one Iced tea for ₡10,000. | The receipt shows the acceptance time and identifies Received as the status reported with confirmation. A separate last-check time appears after a successful private read. | Wait for Ready. Open progress or save the private link. |
| Lost checkout response | The decision is uncertain and the same ₡10,000 meal remains read-only. | The nearby feedback shows when a check or retry is running and when it ends without a confirmed decision. | Check order reads the original decision. Retry safely sends the saved attempt. Recovery preserved the number, lines and total with one SQLite ticket. |
| Current Ready | The private read confirms order 001 is Ready. | The status card shows the successful check at 12:02 PM Costa Rica time. | Go to the Mesa Tica pickup counter, show 001 and pay there. |
| Stale Ready | The previous check found Ready. The outage leaves current readiness unknown. | The card retains the 12:02 PM check time. The warning and the wait instruction precede the earlier pickup directions. | Wait for a fresh Ready update before heading to the counter. |
| Collected | Order 001 was collected and pickup is finished. | The next successful read shows 12:03 PM and replaces the stale Ready display. | No further collection or payment action appears. |
| Cancelled | The separate fixture order 003 shows Cancelled and the recorded reason, “The kitchen lost power.” | The card shows the successful check time alongside the final status. | The display says there is no meal to collect and retains the labeled demo contact. |

The current Ready layout keeps the pickup number near the confirmed status and counter guidance, following the handoff pattern in the [Uber Eats pickup guidance](https://help.uber.com/en-GB/ubereats/restaurants/article/how-to-place-an-order-for-pickup?nodeId=51b6a2ab-4b92-4f1b-ad1e-53980e47b1e1).

## Keyboard and status feedback

- The shared Button preserves focus on Check order or Retry safely while both recovery controls block another activation. Each button exposes its adjacent explanation as its accessible description. The shared status output reports the active operation and its result.
- Clipboard success showed “Link copied” beside the tracking controls. Forcing a clipboard failure after keyboard activation moved focus to the shared Field control. Its label and copy instructions were available, and the read-only input selected the full link. The selection and focus survived a background confirmation refresh.
- The existing tracking checks compare DOM announcements and focus before and after refreshes. A successful unchanged poll updates the last-check time without a new announcement. A meaningful status change, an outage and recovery each provide status feedback without taking focus. The tracking suite also checks Ready at 320 CSS px with enlarged text and runs axe.
- Lint, typecheck, the production build and all 35 Node tests passed. Chromium covered all 83 browser cases across the full run and targeted reruns. The full run passed 81 and flagged two operator resumption assertions that expected the previous wording. The updated assertions check the result of each action and the retained pending state. All five resumption cases and all three confirmation cases passed their targeted reruns.

## Remaining verification

Observe guests answering the three decision questions unaided. Verify announcement timing and manual copy with a live screen reader, then repeat on a physical phone and in the hosted environment. This pass used local Chromium.
