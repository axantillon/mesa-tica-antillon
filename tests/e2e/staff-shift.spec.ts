import type { Page, Request } from "@playwright/test";

import { crc } from "../../src/ordering/money.ts";
import type { Accepted } from "../../src/ordering/types.ts";
import { localTime } from "../../src/staff/format.ts";
import { test, expect, chooseLunch, placeAndCapture } from "../support/browser-shift.ts";
import { closedTime, lateTime } from "../support/shift.ts";
import {
  changeButton,
  kitchen,
  orderMeal,
  readDetail,
  rowFor,
  signIn,
  statusLabel,
} from "../support/staff-browser.ts";
import { ticketState } from "../support/staff-route.ts";
import { progressRegion } from "../support/tracking-browser.ts";

async function assertMeal(page: Page, accepted: Accepted) {
  await expect(
    page.getByRole("heading", { name: `Order ${accepted.summary.pickupNumber}` }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Ticket history", exact: true })
      .getByRole("listitem")
      .filter({ hasText: "Received at checkout" })
      .getByRole("time"),
  ).toHaveText(localTime(accepted.summary.submittedAt) + " (Costa Rica)");
  for (const line of accepted.summary.lines) {
    const item = page.getByRole("listitem").filter({ hasText: `${line.quantity} × ${line.name}` });
    await expect(item.getByText(crc(line.unitCRC) + " each", { exact: true })).toBeVisible();
    await expect(item.getByText(crc(line.subtotalCRC), { exact: true })).toBeVisible();
  }
  await expect(
    page.getByText(crc(accepted.summary.totalCRC), { exact: true }).last(),
  ).toBeVisible();
}

test("Staff T026 and Ordering T033 · one real receipt, prepared and handed over after close", async ({
  page,
  browser,
  origin,
  shift,
}) => {
  shift.setClock(lateTime);
  const staffContext = await browser.newContext();
  try {
    const staff = await staffContext.newPage();
    await signIn(staff, origin, shift, "luis");
    await chooseLunch(page, origin);
    const attempt = page.waitForRequest(
      (request) =>
        new URL(request.url()).pathname === "/api/checkout" && request.method() === "POST",
    );
    const first = await placeAndCapture(page);
    const sent: Request = await attempt;
    const checkoutCredential = sent.headers().authorization?.split(" ")[1];
    expect(Boolean(checkoutCredential)).toBe(true);
    const number = first.summary.pickupNumber;
    const allRead = staff.waitForResponse(
      (result) =>
        new URL(result.url()).searchParams.get("filter") === "All" &&
        result.request().method() === "GET",
    );
    await staff.getByLabel("Queue filter").selectOption("All");
    expect((await allRead).status()).toBe(200);
    await expect(rowFor(staff, number, "Received")).toHaveCount(1);
    const received = await kitchen(staffContext, origin, first, "Received", checkoutCredential);
    expect(received.revision).toBe(0);
    expect(received.history).toHaveLength(1);

    const other = await orderMeal(page, origin, { chicken: 1, tea: 2 });
    const otherNumber = other.summary.pickupNumber;
    const similar = await kitchen(staffContext, origin, other, "Received");
    const replay = await page.request.post(origin + "/api/checkout", {
      headers: { Authorization: sent.headers().authorization, "Content-Type": "application/json" },
      data: sent.postDataJSON(),
    });
    expect(replay.status()).toBe(200);
    const repetition = (await replay.json()) as Accepted;
    expect(repetition.summary.pickupNumber).toBe(number);
    expect(repetition.trackingUrl === first.trackingUrl).toBe(true);
    expect(
      (await kitchen(staffContext, origin, first, "Received", checkoutCredential)).history,
    ).toEqual(received.history);

    await staff.getByLabel("Queue filter").selectOption("Received");
    await expect(
      staff.getByRole("list", { name: "Received orders" }).getByRole("link").first(),
    ).toHaveAccessibleName(`Order ${number}, Received`);
    await rowFor(staff, number, "Received").click();
    await assertMeal(staff, first);
    await changeButton(staff, number, "Preparing").click();
    await expect(statusLabel(staff)).toHaveText("Preparing");
    await kitchen(staffContext, origin, first, "Preparing");

    shift.run(
      "UPDATE dishes SET name='New lunch selection',unit_crc=4650,available=0 WHERE id='chicken-casado'",
    );
    shift.setClock(closedTime);
    await kitchen(staffContext, origin, first, "Preparing");
    await assertMeal(staff, first);
    await changeButton(staff, number, "Ready").click();
    await expect(statusLabel(staff)).toHaveText("Ready");
    await staff.getByRole("link", { name: "Back to Received queue" }).click();
    await rowFor(staff, otherNumber, "Received").click();
    await changeButton(staff, otherNumber, "Preparing").click();
    await expect(statusLabel(staff)).toHaveText("Preparing");
    await changeButton(staff, otherNumber, "Ready").click();
    await expect(statusLabel(staff)).toHaveText("Ready");
    await staff.getByRole("link", { name: "Back to Received queue" }).click();
    await staff.getByLabel("Queue filter").selectOption("Ready");

    const untouched = ticketState(shift, similar.id);
    await rowFor(staff, otherNumber, "Ready").click();
    await assertMeal(staff, other);
    await staff.getByRole("link", { name: "Back to Ready queue" }).click();
    await expect(rowFor(staff, otherNumber, "Ready")).toBeFocused();
    await rowFor(staff, number, "Ready").click();
    await assertMeal(staff, first);
    const ready = await readDetail(staffContext, origin, received.id);
    expect(ready.history.map((event) => event.status)).toEqual(["Received", "Preparing", "Ready"]);
    await page.goto(first.trackingUrl);
    await expect(progressRegion(page).getByText("Ready", { exact: true })).toBeVisible();

    // The simulated counter handoff occurs after verifying the number and quantities.
    const meal = { number, lines: first.summary.lines };
    expect(meal.lines).toEqual(ready.lines);
    await changeButton(staff, meal.number, "Collected").click();
    await expect(statusLabel(staff)).toHaveText("Collected");
    await expect(progressRegion(page).getByText("Collected", { exact: true })).toBeVisible();
    await staff.getByRole("link", { name: "Back to Ready queue" }).click();
    await expect(staff.getByLabel("Queue filter")).toHaveValue("Ready");
    await expect(rowFor(staff, otherNumber, "Ready")).toBeFocused();
    await expect(rowFor(staff, number, "Ready")).toHaveCount(0);
    const final = await kitchen(staffContext, origin, first, "Collected", checkoutCredential);
    expect(final.history.slice(0, -1)).toEqual(ready.history);
    expect(final.history.at(-1)).toMatchObject({
      revision: 3,
      status: "Collected",
      employeeName: "Luis",
      occurredAt: closedTime,
    });
    expect(ticketState(shift, similar.id)).toEqual(untouched);
  } finally {
    await staffContext.close();
  }
});
