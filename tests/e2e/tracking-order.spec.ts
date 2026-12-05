import { crc } from "../../src/ordering/money.ts";
import { test, expect } from "../support/browser-shift.ts";
import { newSecret, trackingPair } from "../support/shift.ts";
import type { TrackingFixture } from "../support/shift.ts";
import { lastCheck, openFixture, progressRegion, snapshot } from "../support/tracking-browser.ts";

test("T006 · first Ready view and distinct accepted meals in a clean browser", async ({
  shift,
  origin,
  browser,
  server,
}) => {
  const { a, b } = trackingPair(shift);
  const context = await browser.newContext({ timezoneId: "Asia/Tokyo" });
  try {
    const page = await context.newPage();
    const requests: string[] = [];
    page.on("request", (request) => requests.push(request.url()));
    const inspect = async (order: TrackingFixture) => {
      const expected = await snapshot(page, origin, order);
      await expect(
        page.getByRole("heading", { name: "Order " + order.pickupNumber }),
      ).toBeVisible();
      await expect(progressRegion(page).getByText(expected.status, { exact: true })).toBeVisible();
      await expect(
        progressRegion(page).getByText(expected.guidance, { exact: true }),
      ).toBeVisible();
      const submitted = page.locator("main > p").filter({ hasText: /^Order submitted/ });
      await expect(submitted).toContainText("(Costa Rica)");
      await expect(submitted.locator("time")).toHaveAttribute("datetime", order.submittedAt);
      await expect(submitted).toContainText(order === a ? "12:00 PM" : "12:01 PM");
      await expect(lastCheck(page)).toHaveAttribute("datetime", expected.checkedAt);
      await expect(lastCheck(page)).toContainText("12:02 PM (Costa Rica)");
      for (const line of order.lines) {
        const item = page.getByRole("listitem").filter({ hasText: line.name });
        await expect(item.getByText(`${line.quantity} × ${crc(line.unitCRC)}`)).toBeVisible();
        await expect(item.getByText(crc(line.subtotalCRC), { exact: true })).toBeVisible();
      }
      await expect(page.locator(".total")).toHaveText("Order total" + crc(order.totalCRC));
    };
    const firstResponse = page.waitForResponse(
      (response) => response.url() === origin + "/api/tracking",
    );
    await openFixture(page, origin, a);
    const request = (await firstResponse).request();
    expect((await request.headerValue("authorization")) === "Bearer " + a.token).toBe(true);
    expect(await request.headerValue("referer")).toBeNull();
    expect(await request.headerValue("cookie")).toBeNull();
    await inspect(a);
    expect(requests.filter((url) => new URL(url).pathname === "/api/tracking")).toHaveLength(1);
    await expect(
      page.getByText("Anyone with this link can view this order. Keep it private."),
    ).toBeVisible();
    await openFixture(page, origin, b);
    await inspect(b);
    await page.reload();
    await inspect(b);

    shift.run(
      "UPDATE dishes SET name='New casado', unit_crc=5000 WHERE id='chicken-casado'; DELETE FROM dishes WHERE id='iced-tea'",
    );
    await openFixture(page, origin, a);
    await inspect(a);
    await openFixture(page, origin, b);
    await inspect(b);
    for (const fragment of ["", "invalid", newSecret(), a.pickupNumber, "999"]) {
      await page.evaluate((value) => {
        location.hash = value;
      }, fragment);
      await expect(
        progressRegion(page).locator("p").filter({ hasText: "Check the full saved link." }),
      ).toBeVisible();
      await expect(page.getByRole("list", { name: "Meal" })).toHaveCount(0);
      await expect(lastCheck(page)).toHaveCount(0);
      await expect(progressRegion(page).getByRole("status")).not.toContainText(/ready|collection/i);
      await openFixture(page, origin, b);
      await expect(page.getByRole("list", { name: "Meal" })).toBeVisible();
    }
    const shell = await page.request.get(origin + "/track");
    const html = await shell.text();
    expect(shell.status()).toBe(200);
    expect(shell.headers()["referrer-policy"]).toBe("no-referrer");
    expect(/Chicken casado|Iced tea|₡10,000|₡6,500/.test(html)).toBe(false);
    for (const { token } of [a, b]) {
      expect([html, server.output(), ...requests].some((entry) => entry.includes(token))).toBe(
        false,
      );
    }
    expect(requests.every((target) => new URL(target).origin === origin)).toBe(true);
    expect(
      requests
        .filter((target) => new URL(target).pathname === "/api/tracking")
        .every((target) => target === origin + "/api/tracking"),
    ).toBe(true);
  } finally {
    await context.close();
  }
});

test("T006 · active Ordering worker leaves the tracking API and private views network-only", async ({
  page,
  context,
  origin,
  shift,
}) => {
  const { a } = trackingPair(shift);
  await page.goto(origin);
  await expect
    .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
    .toBe(true);
  const first = page.waitForResponse((response) => response.url() === origin + "/api/tracking");
  await openFixture(page, origin, a);
  expect((await first).fromServiceWorker()).toBe(false);
  await expect(lastCheck(page)).toBeVisible();
  expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  const cached = await page.evaluate(async () => {
    const names = await caches.keys();
    const entries = await Promise.all(
      names.map(async (name) => (await (await caches.open(name)).keys()).map((key) => key.url)),
    );
    return entries.flat();
  });
  expect(cached.length).toBeGreaterThan(0);
  expect(cached.every((url) => new URL(url).pathname.startsWith("/ordering-assets/"))).toBe(true);
  await context.setOffline(true);
  await expect(
    progressRegion(page).getByText("Order updates are unavailable.", { exact: true }),
  ).toBeVisible();
  await context.setOffline(false);
  await expect(progressRegion(page).getByText("Ready", { exact: true })).toBeVisible();
});
