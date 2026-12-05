import { test, expect } from "../support/browser-shift.ts";
import { trackingPair } from "../support/shift.ts";
import {
  announcement,
  deliver,
  failure,
  installTransport,
  invalid,
  lastCheck,
  openFixture,
  progressRegion,
  reconnect,
  snapshot,
  stale,
  visibility,
  waitForReads,
} from "../support/tracking-browser.ts";

test("T011 · initial deadline, 503, unreadable payload, recovery and a quiet unchanged check", async ({
  page,
  origin,
  shift,
}) => {
  const { a } = trackingPair(shift);
  const ready = await snapshot(page, origin, a);
  await installTransport(page);
  await openFixture(page, origin, a);
  await waitForReads(page, 1);
  await expect(progressRegion(page).getByText("Checking your order…")).toBeVisible();
  const empty = async () => {
    await expect(page.getByRole("list", { name: "Meal" })).toHaveCount(0);
    await expect(lastCheck(page)).toHaveCount(0);
    await expect(progressRegion(page)).not.toContainText(/collect at|pay at/i);
  };
  await empty();
  await page.clock.runFor(4000);
  await expect(announcement(page)).toContainText("We’ll check again.");
  await empty();
  for (const [index, reply, status] of [
    [1, failure, 503],
    [2, { ...ready, lines: undefined }, 200],
  ] as const) {
    await page.clock.runFor(2000);
    await waitForReads(page, index + 1);
    await deliver(page, index, reply, status);
    await empty();
  }
  await page.clock.runFor(2000);
  await waitForReads(page, 4);
  await deliver(page, 3, ready);
  await expect(lastCheck(page)).toHaveAttribute("datetime", ready.checkedAt);
  await expect(announcement(page)).toContainText("Order updates restored.");

  await page.clock.runFor(2000);
  await waitForReads(page, 5);
  await deliver(page, 4, failure, 503);
  await expect(stale(page)).toContainText("Ready");
  await expect(announcement(page)).toContainText("Current readiness is unknown.");
  await expect(lastCheck(page)).toHaveAttribute("datetime", ready.checkedAt);
  await reconnect(page);
  await waitForReads(page, 6);
  await expect(stale(page)).toBeVisible();
  await deliver(page, 5, { error: "unexpected-401" }, 401);
  await expect(stale(page)).toBeVisible();
  await expect(lastCheck(page)).toHaveAttribute("datetime", ready.checkedAt);

  const recovered = "2026-12-04T18:04:00.000Z";
  await page.clock.runFor(2000);
  await waitForReads(page, 7);
  await deliver(page, 6, { ...ready, checkedAt: recovered });
  await expect(lastCheck(page)).toHaveAttribute("datetime", recovered);
  await expect(announcement(page)).toContainText("Order updates restored. Current status: Ready.");
  await page.evaluate(() => {
    const node = document.querySelector(".spoken-progress");
    if (!node) throw new Error("Missing announcement region");
    node.setAttribute("data-announcement-changes", "0");
    new MutationObserver(() => node.setAttribute("data-announcement-changes", "1")).observe(node, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  });
  await page.clock.runFor(2000);
  await waitForReads(page, 8);
  await deliver(page, 7, { ...ready, checkedAt: "2026-12-04T18:05:00.000Z" });
  await expect(lastCheck(page)).toHaveAttribute("datetime", /18:05/);
  await expect(page.locator(".spoken-progress")).toHaveAttribute("data-announcement-changes", "0");
  await page.clock.runFor(2000);
  await waitForReads(page, 9);
  await deliver(page, 8, invalid, 401);
  await expect(
    progressRegion(page).locator("p").filter({ hasText: "Check the full saved link." }),
  ).toBeVisible();
  await empty();
  await page.clock.runFor(10_000);
  await waitForReads(page, 9);
});

test("T011 · hidden Ready goes stale on return, then renders the committed Collected guidance", async ({
  page,
  origin,
  shift,
}) => {
  const { a } = trackingPair(shift);
  const ready = await snapshot(page, origin, a);
  await installTransport(page);
  await openFixture(page, origin, a);
  await waitForReads(page, 1);
  await deliver(page, 0, ready);
  await expect(lastCheck(page)).toHaveAttribute("datetime", ready.checkedAt);
  await visibility(page, true);
  await page.clock.runFor(12_000);
  await waitForReads(page, 1);
  shift.setStatus(a.pickupNumber, "Collected");
  await visibility(page, false);
  await waitForReads(page, 2);
  await expect(stale(page)).toContainText("Ready");
  await expect(announcement(page)).toContainText("Current readiness is unknown.");
  await expect(lastCheck(page)).toHaveAttribute("datetime", ready.checkedAt);
  await deliver(page, 1, await snapshot(page, origin, a));
  await expect(announcement(page)).toContainText(
    "Current status: Collected. Your order was collected.",
  );
  await expect(progressRegion(page)).not.toContainText(/collect at|pay at collection/i);
});

test("T011 · a detached initialized file makes the link unavailable until its original file returns", async ({
  page,
  context,
  shift,
  origin,
}) => {
  const { a } = trackingPair(shift);
  await openFixture(page, origin, a);
  await expect(lastCheck(page)).toBeVisible();
  shift.detach();
  const fresh = await context.newPage();
  try {
    await openFixture(fresh, origin, a);
    await expect(announcement(fresh)).toContainText("We’ll check again.");
    await expect(lastCheck(fresh)).toHaveCount(0);
    await expect(stale(page)).toContainText("Ready");
  } finally {
    shift.reattach();
  }
  await expect(announcement(page)).toContainText("Order updates restored. Current status: Ready.");
  await expect(fresh.getByRole("heading", { name: "Order " + a.pickupNumber })).toBeVisible();
});
