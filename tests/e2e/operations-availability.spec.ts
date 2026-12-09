import type { APIRequestContext } from "@playwright/test";

import type { Rejected } from "../../src/ordering/types.ts";
import type { Menu } from "../../src/restaurant/menu.ts";
import { chooseLunch, expect, placeAndCapture, test } from "../support/browser-shift.ts";
import { changeAvailability, record } from "../support/operations.ts";
import { startShift } from "../support/shift.ts";
import {
  changeButton,
  detailUrl,
  kitchen,
  orderMeal,
  signIn,
  statusLabel,
} from "../support/staff-browser.ts";
import { openOriginal } from "../support/staff-tracking.ts";

async function flags(request: APIRequestContext, origin: string) {
  const result = await request.get(origin + "/api/menu");
  const menu: Menu = await result.json();
  return menu.dishes.map(({ id, available }) => [id, available]);
}

test("a stale reviewed meal gets its original correction after restock, while existing work is fulfillable", async ({
  page,
  browser,
  shift,
}) => {
  test.setTimeout(60_000);
  const oldGuest = await browser.newContext();
  const staff = await browser.newContext();
  const tracking = await browser.newContext();
  let service = await startShift(shift, 0, { launcher: true });
  const { origin, port } = service;
  try {
    const original = await orderMeal(await oldGuest.newPage(), origin, { chicken: 1, tea: 0 });
    expect(original.summary.totalCRC).toBe(4500);
    const prep = await staff.newPage();
    await signIn(prep, origin, shift, "luis");
    const before = await kitchen(staff, origin, original, "Received");
    await chooseLunch(page, origin, { chicken: 1, tea: 1 });
    await expect(page.locator(".total")).toContainText("₡5,500");
    const initialFlags = await flags(page.request, origin);
    const soldOut = initialFlags.map(([id, value]) => [id, id === "chicken-casado" ? 0 : value]);
    const menu = await oldGuest.newPage();
    const chicken = menu
      .getByRole("listitem")
      .filter({ has: menu.getByRole("heading", { name: "Chicken casado" }) });

    for (let attempt = 0; attempt < 2; attempt++) {
      changeAvailability(shift, "sold-out");
      await menu.goto(origin);
      await expect(chicken.getByText("₡4,500")).toBeVisible();
      await expect(chicken.getByText("Unavailable", { exact: true })).toBeVisible();
      await expect(chicken.getByRole("button", { name: "Add Chicken casado" })).toHaveCount(0);
      expect(await flags(menu.request, origin)).toEqual(soldOut);
    }

    let rejected: Rejected | undefined;
    let authorization: string | null = null;
    let reviewed: Buffer | null = null;
    await page.route(
      "**/api/checkout",
      async (route) => {
        const request = route.request();
        authorization = await request.headerValue("Authorization");
        reviewed = request.postDataBuffer();
        const response = await route.fetch();
        rejected = await response.json();
        await route.fulfill({ response });
      },
      { times: 1 },
    );
    const place = page.getByRole("button", { name: "Place order" });
    await place.focus();
    await page.keyboard.press("Enter");
    const correction = page.getByRole("region", { name: "Order not placed" });
    await expect(correction).toContainText("Chicken casado · Sold out");
    expect(rejected?.outcome).toBe("rejected");
    await expect(correction.getByRole("heading")).toBeFocused();
    await expect(page.getByLabel("Quantity for Chicken casado")).toBeEditable();
    await expect(page.getByLabel("Quantity for Chicken casado")).toHaveValue("1");
    await expect(page.getByLabel("Quantity for Iced tea")).toHaveValue("1");
    expect(shift.snapshot().orders).toHaveLength(1);
    expect(await kitchen(staff, origin, original, "Received")).toEqual(before);

    await prep.goto(detailUrl(origin, before.id));
    for (const status of ["Preparing", "Ready", "Collected"] as const) {
      await changeButton(prep, before.pickupNumber, status).click();
      await expect(statusLabel(prep)).toHaveText(status);
    }
    await service.stop();
    service = await startShift(shift, port, { launcher: true });
    await menu.goto(origin);
    await expect(chicken.getByRole("button", { name: "Add Chicken casado" })).toHaveCount(0);
    expect(await flags(menu.request, origin)).toEqual(soldOut);
    for (let attempt = 0; attempt < 2; attempt++) {
      changeAvailability(shift, "available");
      await menu.goto(origin);
      await expect(chicken.getByRole("button", { name: "Add Chicken casado" })).toBeEnabled();
      expect(await flags(menu.request, origin)).toEqual(initialFlags);
    }
    const saved = shift.snapshot();
    const retried = await page.request.post(origin + "/api/checkout", {
      headers: {
        Authorization: authorization ?? "",
        "Content-Type": "application/json",
      },
      data: reviewed ?? undefined,
    });
    expect(retried.status()).toBe(200);
    expect(await retried.json()).toEqual(rejected);
    expect(shift.snapshot()).toEqual(saved);

    await page.getByRole("button", { name: "Review order" }).click();
    const fresh = await placeAndCapture(page);
    expect(fresh.summary.pickupNumber).not.toBe(before.pickupNumber);
    await kitchen(staff, origin, fresh, "Received");
    await kitchen(staff, origin, original, "Collected");
    const persisted = shift.snapshot();
    expect(persisted.orders).toHaveLength(2);

    const tracker = await tracking.newPage();
    await openOriginal(tracker, original);
    for (const identity of [page, tracker, prep]) {
      await expect(
        identity.getByRole("button", { name: /set availability|sold out|restock/i }),
      ).toHaveCount(0);
      const denied = await identity.request.post(origin + "/api/menu", {
        data: { id: "chicken-casado", state: "sold-out" },
      });
      expect(denied.status()).toBe(405);
    }
    expect(await flags(menu.request, origin)).toEqual(initialFlags);
    expect(shift.snapshot()).toEqual(persisted);
    record("availability", {
      original: original.summary.pickupNumber,
      originalStatus: "Collected",
      originalTotalCRC: original.summary.totalCRC,
      fresh: fresh.summary.pickupNumber,
      freshStatus: "Received",
      freshTotalCRC: fresh.summary.totalCRC,
      sameRejectionAfterRestock: true,
    });
  } finally {
    await service.stop();
    await Promise.all([oldGuest.close(), staff.close(), tracking.close()]);
  }
});
