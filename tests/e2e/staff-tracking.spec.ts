import type { BrowserContext } from "@playwright/test";

import { test, expect, chooseLunch, placeAndCapture } from "../support/browser-shift.ts";
import { closedTime, lateTime } from "../support/shift.ts";
import {
  changeButton,
  detailPath,
  detailUrl,
  kitchen,
  orderMeal,
  readDetail,
  signIn,
  statusLabel,
} from "../support/staff-browser.ts";
import { openOriginal, verifyGuest } from "../support/staff-tracking.ts";

async function protectedErrors(guest: BrowserContext, origin: string, number: string) {
  for (const path of ["/api/tracking", "/api/staff/orders?filter=All"]) {
    const result = await guest.request.get(origin + path, {
      headers: { Authorization: "Bearer " + number },
    });
    expect(result.status()).toBe(401);
    const data = await result.json();
    expect(
      /pickupNumber|submittedAt|employee|revision|history|guidance/i.test(
        Object.keys(data).join(" "),
      ),
    ).toBe(false);
  }
}

test("T025 · real original link follows the matched meal through collection without reload", async ({
  page,
  browser,
  origin,
  shift,
}) => {
  shift.setClock(lateTime);
  const staff = await browser.newContext();
  const coworker = await browser.newContext();
  const visitor = await browser.newContext();
  const reopen = await browser.newContext();
  try {
    const order = await orderMeal(page, origin);
    const receiptA = page.url();
    await chooseLunch(page, origin, { chicken: 1, tea: 2 });
    const orderB = await placeAndCapture(page);
    const receiptB = page.url();
    const prep = await staff.newPage();
    const counter = await coworker.newPage();
    const guest = await visitor.newPage();
    await signIn(prep, origin, shift, "luis");
    await signIn(counter, origin, shift, "elena");
    const initial = await kitchen(staff, origin, order, "Received");
    const { id, pickupNumber } = initial;
    await prep.goto(detailUrl(origin, id));
    await openOriginal(guest, order);
    await verifyGuest(guest, origin, order, "Received");
    await protectedErrors(visitor, origin, pickupNumber);
    await changeButton(prep, pickupNumber, "Preparing").click();
    await verifyGuest(guest, origin, order, "Preparing");
    await changeButton(prep, pickupNumber, "Ready").click();
    await verifyGuest(guest, origin, order, "Ready");
    const { id: idB, pickupNumber: numberB } = await kitchen(staff, origin, orderB, "Received");
    const staffB = await staff.newPage();
    await staffB.goto(detailUrl(origin, idB));
    await changeButton(staffB, numberB, "Preparing").click();
    await expect(statusLabel(staffB)).toHaveText("Preparing");
    const guestB = await visitor.newPage();
    await openOriginal(guestB, orderB);
    await changeButton(staffB, numberB, "Cancelled").click();
    const reason = "Kitchen equipment failed.";
    await staffB.getByLabel("Reason for the guest").fill(reason);
    expect("cancellationReason" in (await verifyGuest(guestB, origin, orderB, "Preparing"))).toBe(
      false,
    );
    await expect(guestB.getByText(reason, { exact: false })).toHaveCount(0);
    const secondGuest = await reopen.newPage();
    await openOriginal(secondGuest, order);
    await verifyGuest(secondGuest, origin, order, "Ready");
    shift.setClock(closedTime);
    await counter.goto(detailUrl(origin, id));
    await expect(statusLabel(counter)).toHaveText("Ready");
    const ready = await readDetail(coworker, origin, id);
    expect(ready.lines).toEqual(order.summary.lines);
    expect(ready.pickupNumber).toBe(pickupNumber);
    // The matched meal is handed over before the counter employee records collection.
    await changeButton(counter, pickupNumber, "Collected").click();
    await verifyGuest(guest, origin, order, "Collected");
    const final = await kitchen(coworker, origin, order, "Collected");
    expect(final.history.map(({ status, employeeName }) => [status, employeeName])).toEqual([
      ["Received", null],
      ["Preparing", "Luis"],
      ["Ready", "Luis"],
      ["Collected", "Elena"],
    ]);
    await staffB.getByRole("button", { name: `Confirm cancellation for order ${numberB}` }).click();
    const cancel = await verifyGuest(guestB, origin, orderB, "Cancelled");
    expect(cancel.cancellationReason).toBe(reason);
    expect(cancel.demoContact).toEqual({
      label: "Demo contact — not monitored",
      address: "demo-contact@example.invalid",
    });
    expect((await kitchen(staff, origin, orderB, "Cancelled")).cancellationReason).toBe(reason);
    const freshAfterClose = await browser.newContext();
    try {
      const fresh = await freshAfterClose.newPage();
      await openOriginal(fresh, order);
      await verifyGuest(fresh, origin, order, "Collected");
      await openOriginal(fresh, orderB);
      expect((await verifyGuest(fresh, origin, orderB, "Cancelled")).cancellationReason).toBe(
        reason,
      );
    } finally {
      await freshAfterClose.close();
    }
    await page.goto(receiptA);
    await verifyGuest(page, origin, order, "Collected");
    await page.goto(receiptB);
    await verifyGuest(page, origin, orderB, "Cancelled");
  } finally {
    await Promise.all([staff.close(), coworker.close(), visitor.close(), reopen.close()]);
  }
});

for (const source of ["Received", "Preparing", "Ready"] as const) {
  test(`T025 · original link shares only the accepted cancellation from ${source}`, async ({
    page,
    browser,
    origin,
    shift,
  }) => {
    shift.setClock(lateTime);
    const staff = await browser.newContext();
    const coworker = await browser.newContext();
    const visitor = await browser.newContext();
    const reopen = await browser.newContext();
    try {
      const order = await orderMeal(page, origin);
      const prep = await staff.newPage();
      const counter = await coworker.newPage();
      const guest = await visitor.newPage();
      await signIn(prep, origin, shift, "elena");
      await signIn(counter, origin, shift, "luis");
      const { id, pickupNumber } = await kitchen(staff, origin, order, "Received");
      await prep.goto(detailUrl(origin, id));
      if (source !== "Received") {
        await changeButton(prep, pickupNumber, "Preparing").click();
        await expect(statusLabel(prep)).toHaveText("Preparing");
      }
      if (source === "Ready") {
        await changeButton(prep, pickupNumber, "Ready").click();
        await expect(statusLabel(prep)).toHaveText("Ready");
        await counter.goto(detailUrl(origin, id));
        await expect(statusLabel(counter)).toHaveText("Ready");
      }
      await openOriginal(guest, order);
      const before = await kitchen(staff, origin, order, source);
      await changeButton(prep, pickupNumber, "Cancelled").click();
      const reason =
        "  A power interruption affected the kitchen.\nThis meal cannot be completed.  ";
      await prep.getByLabel("Reason for the guest").fill(reason);
      const draft = await verifyGuest(guest, origin, order, source);
      expect("cancellationReason" in draft).toBe(false);
      await expect(guest.getByText(/power interruption affected the kitchen/)).toHaveCount(0);
      shift.setClock(closedTime);
      const confirm = prep.getByRole("button", {
        name: `Confirm cancellation for order ${pickupNumber}`,
      });

      if (source === "Ready") {
        await counter.route(
          "**" + detailPath(id) + "/changes",
          async (route) => {
            await confirm.click();
            await expect(statusLabel(prep)).toHaveText("Cancelled");
            const conflict = await route.fetch();
            expect(conflict.status()).toBe(409);
            await route.fulfill({ response: conflict });
          },
          { times: 1 },
        );
        // Luis completed the matched handoff before Elena's cancellation won.
        await changeButton(counter, pickupNumber, "Collected").click();
        await expect(counter.getByText(/Take the pickup number.*shift operator/)).toBeVisible();
      } else {
        await confirm.click();
      }
      const observed = await verifyGuest(guest, origin, order, "Cancelled");
      expect(observed.cancellationReason).toBe(reason);
      expect(Boolean(observed.demoContact?.label)).toBe(true);
      await expect(
        guest.getByText(observed.demoContact?.label ?? "", { exact: false }).first(),
      ).toBeVisible();
      await expect(guest.locator(".cancellation-reason")).toContainText(
        "A power interruption affected the kitchen",
      );
      const final = await kitchen(staff, origin, order, "Cancelled");
      expect(final.history.slice(0, -1)).toEqual(before.history);
      expect(final.history.at(-1)).toMatchObject({
        previousStatus: source,
        status: "Cancelled",
        employeeName: "Elena",
      });
      expect(final.cancellationReason).toBe(reason);
      const freshGuest = await reopen.newPage();
      await openOriginal(freshGuest, order);
      expect((await verifyGuest(freshGuest, origin, order, "Cancelled")).cancellationReason).toBe(
        reason,
      );
    } finally {
      await Promise.all([staff.close(), coworker.close(), visitor.close(), reopen.close()]);
    }
  });
}
