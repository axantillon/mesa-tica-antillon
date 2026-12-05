import { test, expect } from "../support/browser-shift.ts";
import { trackingPair } from "../support/shift.ts";
import {
  announcement,
  belongsTo,
  releaseBody,
  deliver,
  failure,
  headers,
  installTransport,
  invalid,
  lastCheck,
  openFixture,
  progressRegion,
  reconnect,
  snapshot,
  stale,
  switchLink,
  waitForReads,
} from "../support/tracking-browser.ts";

for (const older of ["ready", "ready during stale", "failure", "invalid"] as const) {
  test(`T012 · a retired ${older} result cannot replace the latest view or retry`, async ({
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
    await expect(lastCheck(page)).toBeVisible();
    const menu = page.getByRole("link", { name: "Menu", exact: true });
    await menu.focus();
    await page.locator(".status-word").evaluate((node) => {
      const selection = getSelection();
      selection?.selectAllChildren(node);
    });
    await page.clock.runFor(2000);
    await waitForReads(page, 2);
    // Hold the older response after its JSON parse has started.
    if (older !== "failure")
      await headers(
        page,
        1,
        older === "invalid" ? invalid : ready,
        older === "invalid" ? 401 : 200,
      );
    shift.setStatus(a.pickupNumber, "Collected");
    const collected = await snapshot(page, origin, a);
    expect(collected.checkedAt).toBe(ready.checkedAt);
    await reconnect(page);
    await waitForReads(page, 3);
    expect(await page.evaluate(() => window.trackingTest.pending[1].signal?.aborted)).toBe(true);
    await deliver(page, 2, collected);
    await expect(announcement(page)).toContainText("Current status: Collected");
    await expect(menu).toBeFocused();
    if (older === "ready during stale") {
      await page.clock.runFor(2000);
      await waitForReads(page, 4);
      await deliver(page, 3, failure, 503);
      await expect(stale(page)).toContainText("Collected");
    }
    const prior = await progressRegion(page).ariaSnapshot();
    const textBefore = await page.evaluate(() => window.trackingTest.observations.length);
    const selection = await page.evaluate(() => getSelection()?.toString());
    if (older === "failure") await deliver(page, 1, failure, 503);
    else await releaseBody(page, 1);
    await expect(lastCheck(page)).toHaveAttribute("datetime", collected.checkedAt);
    expect(await progressRegion(page).ariaSnapshot()).toBe(prior);
    expect(await page.evaluate(() => window.trackingTest.observations.length)).toBe(textBefore);
    expect(await page.evaluate(() => getSelection()?.toString())).toBe(selection);
    await expect(menu).toBeFocused();
    await expect(progressRegion(page)).not.toContainText(/collect at|pay at collection/i);
    await page.clock.runFor(2000);
    await waitForReads(page, older === "ready during stale" ? 5 : 4);
  });
}

for (const late of ["success", "failure", "invalid"] as const) {
  test(`T012 · A’s retired ${late} cannot populate B after B’s first deadline`, async ({
    page,
    origin,
    shift,
  }) => {
    const { a, b } = trackingPair(shift);
    const ready = await snapshot(page, origin, a);
    const received = await snapshot(page, origin, b);
    await installTransport(page);
    await openFixture(page, origin, a);
    await waitForReads(page, 1);
    await deliver(page, 0, ready);
    await expect(lastCheck(page)).toBeVisible();
    await page.clock.runFor(2000);
    await waitForReads(page, 2);
    await switchLink(page, b);
    await waitForReads(page, 3);
    await belongsTo(page, 2, b);
    await expect(page.getByRole("list", { name: "Meal" })).toHaveCount(0);
    await expect(lastCheck(page)).toHaveCount(0);
    await expect(announcement(page)).toBeEmpty();
    await expect(progressRegion(page)).not.toContainText(/Ready|₡10,000|unavailable/);
    await headers(page, 2, received);
    await page.clock.runFor(4000);
    await expect(announcement(page)).toContainText("We’ll check again.");
    const prior = await progressRegion(page).ariaSnapshot();
    const count = await page.evaluate(() => window.trackingTest.observations.length);
    if (late === "success") await deliver(page, 1, ready);
    else if (late === "failure") await deliver(page, 1, failure, 503);
    else await deliver(page, 1, invalid, 401);
    await releaseBody(page, 2);
    expect(await progressRegion(page).ariaSnapshot()).toBe(prior);
    expect(await page.evaluate(() => window.trackingTest.observations.length)).toBe(count);
    await page.clock.runFor(2000);
    await waitForReads(page, 4);
    await belongsTo(page, 3, b);
    await deliver(page, 3, received);
    await expect(page.getByRole("heading", { name: "Order " + b.pickupNumber })).toBeVisible();
    await expect(page.locator(".total")).toContainText("₡6,500");
    await expect(announcement(page)).not.toContainText(/pay now|collect at/i);
  });
}

test("T012 · history and page restoration create a new opening, despite the same link and server time", async ({
  page,
  origin,
  shift,
}) => {
  const { a, b } = trackingPair(shift);
  const ready = await snapshot(page, origin, a);
  await installTransport(page);
  await openFixture(page, origin, a);
  await waitForReads(page, 1);
  await headers(page, 0, ready);
  await switchLink(page, b);
  await waitForReads(page, 2);
  await page.goBack();
  await waitForReads(page, 3);
  await belongsTo(page, 2, a);
  await releaseBody(page, 0);
  await expect(announcement(page)).toBeEmpty();
  await expect(lastCheck(page)).toHaveCount(0);

  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })),
  );
  expect(await page.evaluate(() => window.trackingTest.pending[2].signal?.aborted)).toBe(true);
  await deliver(page, 2, ready);
  await expect(lastCheck(page)).toHaveCount(0);
  await expect(announcement(page)).toBeEmpty();
  await page.clock.runFor(8000);
  await waitForReads(page, 3);

  shift.setStatus(a.pickupNumber, "Collected");
  const collected = await snapshot(page, origin, a);
  expect(collected.checkedAt).toBe(ready.checkedAt);
  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })),
  );
  await waitForReads(page, 4);
  await deliver(page, 3, collected);
  await expect(announcement(page)).toContainText("Current status: Collected");
  await expect(progressRegion(page)).not.toContainText(/collect at|pay at collection/i);
});
