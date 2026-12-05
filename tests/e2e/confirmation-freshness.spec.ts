import type { Status } from "../../src/ordering/types.ts";
import {
  test,
  expect,
  chooseLunch,
  deferred,
  placeAndCapture,
  progressReply,
  reply,
  watchCheckout,
} from "../support/browser-shift.ts";
import { openOriginal } from "../support/staff-tracking.ts";

test("controlled private replies cover all five states with fixed accepted purchase terms", async ({
  page,
  origin,
  shift,
}) => {
  await chooseLunch(page, origin);
  const accepted = await placeAndCapture(page);
  let status: Status = "Received";
  let minute = 1;
  await page.route("**/api/tracking", (route) =>
    reply(route, progressReply(accepted, status, minute++)),
  );
  const original = shift.snapshot();
  for (const next of ["Received", "Preparing", "Ready", "Collected", "Cancelled"] as const) {
    status = next;
    await page.reload();
    await expect(page.getByText(status, { exact: true })).toBeVisible();
    await expect(page.getByText("Order total", { exact: true })).toBeVisible();
    await expect(page.locator(".total")).toContainText("₡10,000");
    const progress = page.getByRole("region", { name: "Order progress" });
    if (status === "Ready")
      await expect(
        progress.getByText(/Collect at the Mesa Tica pickup counter/).first(),
      ).toContainText(accepted.summary.pickupNumber);
    if (status === "Collected" || status === "Cancelled")
      await expect(progress.getByText(/pay at collection|collect at/i)).toHaveCount(0);
    if (status === "Cancelled") {
      await expect(
        progress.locator("p").filter({ hasText: /A power interruption affected the kitchen\./ }),
      ).toBeVisible();
      await expect(
        progress.locator("p").filter({ hasText: /Demo contact — not monitored/ }),
      ).toBeVisible();
    }
  }
  expect(shift.snapshot()).toEqual(original);
});

test("last-known Ready survives offline return; fresh success wins and invalid link clears its directions", async ({
  page,
  context,
  origin,
}) => {
  const seen = await watchCheckout(page);
  await chooseLunch(page, origin);
  await expect
    .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
    .toBe(true);
  const accepted = await placeAndCapture(page);
  await expect(page.getByText(/^Received$/)).toBeVisible();
  await expect(page.getByText(/Last checked/)).toHaveCount(0);
  const delay = deferred();
  let read = 0;
  let scenario = "ready";
  await context.route("**/api/tracking", async (route) => {
    read++;
    if (scenario === "invalid") return reply(route, { error: "invalid-link" }, 401);
    if (scenario === "unavailable") return reply(route, { error: "unavailable" }, 503);
    if (scenario === "race" && read === 1) {
      await delay.until;
      return reply(route, progressReply(accepted, "Ready", 8));
    }
    return reply(
      route,
      progressReply(
        accepted,
        scenario === "race" ? "Collected" : "Ready",
        scenario === "race" ? 9 : 7,
      ),
    );
  });
  await page.reload();
  await expect(page.getByText("Ready", { exact: true })).toBeVisible();
  const checked = await page.getByText(/Last checked/).innerText();
  const receiptUrl = page.url();
  await page.close();
  scenario = "unavailable";
  await context.setOffline(true);
  const returning = await context.newPage();
  await returning.goto(receiptUrl);
  await expect(returning.getByText("Last known status · Ready", { exact: true })).toBeVisible();
  await expect(returning.getByText(/^Last-known instructions · Collect/)).toBeVisible();
  await expect(returning.getByText(checked, { exact: true })).toBeVisible();
  expect(
    (await returning.getByRole("link", { name: "View progress" }).getAttribute("href")) ===
      accepted.trackingUrl,
  ).toBe(true);
  await context.setOffline(false);
  await expect(
    returning.getByText("Order updates are unavailable.", { exact: true }),
  ).toBeVisible();
  scenario = "race";
  read = 0;
  await returning.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect.poll(() => read).toBe(1);
  await returning.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(returning.getByText("Collected", { exact: true })).toBeVisible();
  delay.release();
  await expect(returning.getByText("Collected", { exact: true })).toBeVisible();
  await expect(returning.getByText(/Collect at the Mesa Tica pickup counter/)).toHaveCount(0);
  scenario = "ready";
  await returning.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(returning.getByText("Ready", { exact: true })).toHaveCount(0);
  scenario = "invalid";
  await returning.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(
    returning.getByText(/saved link cannot verify this order’s current progress/),
  ).toBeVisible();
  await expect(
    returning.getByRole("heading", { name: `Order ${accepted.summary.pickupNumber}` }),
  ).toBeVisible();
  await expect(returning.getByText("Order total", { exact: true })).toBeVisible();
  await expect(returning.getByText(/Ready|Collect at/)).toHaveCount(0);
  expect(seen.posts).toBe(1);
});

test("a definitive invalid-link reply clears a saved Ready status and its instructions", async ({
  page,
  origin,
  shift,
}) => {
  await chooseLunch(page, origin);
  const accepted = await placeAndCapture(page);
  let invalidate = false;
  await page.route("**/api/tracking", (route) =>
    invalidate
      ? reply(route, { error: "invalid-link" }, 401)
      : reply(route, progressReply(accepted, "Ready", 4)),
  );
  await page.reload();
  await expect(page.getByText("Ready", { exact: true })).toBeVisible();
  await expect(page.getByText(/^Collect at the Mesa Tica pickup counter/)).toBeVisible();
  const before = shift.snapshot();
  invalidate = true;
  await page.reload();
  await expect(
    page.getByText(/saved link cannot verify this order’s current progress/),
  ).toBeVisible();
  await expect(
    page.getByRole("status").filter({ hasText: /saved link cannot verify/ }),
  ).toBeVisible();
  await expect(page.getByText(/Ready|Collect at the Mesa Tica pickup counter/)).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: `Order ${accepted.summary.pickupNumber}` }),
  ).toBeVisible();
  await expect(page.getByText("2 × ₡4,500")).toBeVisible();
  await expect(page.locator(".total")).toContainText("₡10,000");
  expect(
    (await page.getByRole("link", { name: "View progress" }).getAttribute("href")) ===
      accepted.trackingUrl,
  ).toBe(true);
  expect(shift.snapshot()).toEqual(before);
});

test("T010 · saved A confirmation stays useful when B’s first standalone check fails", async ({
  page,
  origin,
  shift,
}) => {
  await chooseLunch(page, origin);
  const a = await placeAndCapture(page);
  const receiptA = page.url();
  await chooseLunch(page, origin, { chicken: 1, tea: 2 });
  const b = await placeAndCapture(page);
  const before = shift.snapshot();

  await page.route("**/api/tracking", (route) => reply(route, { error: "unavailable" }, 503));
  await openOriginal(page, b);
  await expect(page.locator("main p").filter({ hasText: /haven’t confirmed/ })).toBeVisible();
  await expect(page.getByRole("list", { name: "Meal" })).toHaveCount(0);
  await expect(page.locator("time")).toHaveCount(0);
  await expect(page.getByText(/pay at collection/i)).toHaveCount(0);

  await page.goto(receiptA);
  await expect(
    page.getByRole("heading", { name: "Order " + a.summary.pickupNumber }),
  ).toBeVisible();
  await expect(page.locator(".total")).toContainText("₡10,000");
  await expect(page.getByText("Last known status · Received", { exact: true })).toBeVisible();
  await expect(page.getByText(/Last checked/)).toHaveCount(0);
  expect(
    (await page.getByRole("link", { name: "View progress" }).getAttribute("href")) ===
      a.trackingUrl,
  ).toBe(true);
  await page.unroute("**/api/tracking");
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.getByText("Received", { exact: true })).toBeVisible();
  await expect(page.getByText(/Last checked/)).toBeVisible();
  expect(JSON.stringify(shift.snapshot()) === JSON.stringify(before)).toBe(true);
});
