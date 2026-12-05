import AxeBuilder from "@axe-core/playwright";

import type { Status } from "../../src/ordering/types.ts";
import { test, expect } from "../support/browser-shift.ts";
import { trackingPair } from "../support/shift.ts";
import {
  announcement,
  deliver,
  failure,
  installTransport,
  lastCheck,
  openFixture,
  progressRegion,
  reconnect,
  snapshot,
  stale,
  waitForReads,
} from "../support/tracking-browser.ts";

for (const status of ["Received", "Preparing", "Ready", "Collected", "Cancelled"] as const) {
  test(`T015 · accessible ${status} guidance stays qualified during outage and recovers`, async ({
    page,
    shift,
    origin,
  }) => {
    const { a, b } = trackingPair(shift);
    const active = status === "Ready" || status === "Collected" ? a : b;
    const reason = "  The kitchen lost power.\nWe couldn’t finish the meal. <Please call>  ";
    if (status === "Preparing" || status === "Collected" || status === "Cancelled") {
      shift.setStatus(
        active.pickupNumber,
        status as Status,
        status === "Cancelled" ? reason : undefined,
      );
    }
    const data = await snapshot(page, origin, active);
    await installTransport(page);
    await page.setViewportSize(
      status === "Ready" ? { width: 320, height: 650 } : { width: 1220, height: 800 },
    );
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openFixture(page, origin, active);
    await waitForReads(page, 1);
    await deliver(page, 0, data);
    const region = progressRegion(page);
    const guidance = region.locator("p").filter({ hasText: data.guidance });
    await expect(guidance).toBeVisible();
    await expect(announcement(page)).toHaveAttribute("aria-atomic", "true");
    await expect(announcement(page)).toContainText(data.guidance);
    await expect(lastCheck(page)).toHaveAttribute("datetime", data.checkedAt);
    await expect(page.getByText("Order total")).toBeVisible();
    if (status === "Ready") {
      await expect(guidance).toContainText(
        "Collect at the Mesa Tica pickup counter. Show your order number and pay at collection.",
      );
      await expect(guidance).toContainText(active.pickupNumber);
      await expect(announcement(page)).toContainText(active.pickupNumber);
    }
    if (status === "Received" || status === "Preparing")
      await expect(guidance).toContainText(/Wait for Ready.*pay at collection/);
    if (status === "Collected" || status === "Cancelled")
      await expect(region).not.toContainText(/pay at collection|collect at|already paid/i);

    await page.keyboard.press("Tab");
    const brand = page.getByRole("link", { name: "Mesa Tica", exact: true });
    await expect(brand).toBeFocused();
    expect(await brand.evaluate((element) => getComputedStyle(element).outlineStyle)).toBe("solid");
    expect((await brand.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
    });
    expect(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth)).toBe(
      true,
    );
    if (status === "Ready")
      expect(
        (await new AxeBuilder({ page }).analyze()).violations.map((issue) => issue.id),
      ).toEqual([]);

    // A meaningful transition bypasses the scheduled timer, while stable controls keep focus.
    await reconnect(page);
    await waitForReads(page, 2);
    await deliver(page, 1, failure, 503);
    await expect(stale(page)).toContainText(status);
    await expect(lastCheck(page)).toHaveAttribute("datetime", data.checkedAt);
    await expect(brand).toBeFocused();
    const readingOrder = await region.ariaSnapshot();
    expect(readingOrder.indexOf("Order updates are unavailable")).toBeLessThan(
      readingOrder.indexOf("Last known status"),
    );
    expect(readingOrder.indexOf("Last known status")).toBeLessThan(
      readingOrder.indexOf("Last-known instructions"),
    );
    if (status === "Ready")
      await expect(announcement(page)).toContainText("Current readiness is unknown.");
    if (status === "Collected" || status === "Cancelled")
      await expect(region).not.toContainText(/pay at collection|collect at|already paid/i);
    if (status === "Cancelled") {
      expect(await page.locator(".cancellation-reason").textContent()).toBe("Reason · " + reason);
      await expect(region).toContainText(
        "Demo contact — not monitored · demo-contact@example.invalid",
      );
      await expect(announcement(page)).toContainText("Demo contact — not monitored");
      await expect(announcement(page)).toContainText("<Please call>");
    }
    await reconnect(page);
    await waitForReads(page, 3);
    await deliver(page, 2, { ...data, checkedAt: "2026-12-04T18:06:00.000Z" });
    await expect(announcement(page)).toContainText(
      `Order updates restored. Current status: ${status}.`,
    );
    await expect(lastCheck(page)).toHaveAttribute("datetime", /18:06/);
    await expect(brand).toBeFocused();
  });
}
