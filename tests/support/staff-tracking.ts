import type { Page } from "@playwright/test";

import { crc } from "../../src/ordering/money.ts";
import type { Accepted, GuestSummary, Status } from "../../src/ordering/types.ts";
import { expect } from "./browser-shift.ts";

const costaRica = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Costa_Rica",
  dateStyle: "medium",
  timeStyle: "short",
});

export async function openOriginal(page: Page, accepted: Accepted) {
  try {
    const response = await page.goto(accepted.trackingUrl);
    if (response) expect(response.status()).toBe(200);
    expect(page.url() === accepted.trackingUrl).toBe(true);
  } catch {
    throw new Error("The checkout-issued private link did not open");
  }
}

export async function verifyGuest(page: Page, origin: string, accepted: Accepted, status: Status) {
  await expect(page.getByText(status, { exact: true })).toBeVisible();
  const token = new URL(accepted.trackingUrl).hash.slice(1);
  const result = await page.request.get(origin + "/api/tracking", {
    headers: { Authorization: "Bearer " + token },
  });
  expect(result.status()).toBe(200);
  expect(result.headers()["cache-control"]).toMatch(/private, no-store/);
  const summary: GuestSummary = await result.json();
  expect(summary.status).toBe(status);
  expect(summary.pickupNumber).toBe(accepted.summary.pickupNumber);
  expect(summary.submittedAt).toBe(accepted.summary.submittedAt);
  expect(summary.lines).toEqual(accepted.summary.lines);
  expect(summary.totalCRC).toBe(accepted.summary.totalCRC);
  expect(Number.isFinite(Date.parse(summary.checkedAt ?? ""))).toBe(true);
  const publicFields = [
    "checkedAt",
    "guidance",
    "lines",
    "pickupNumber",
    "status",
    "submittedAt",
    "totalCRC",
  ];
  expect(Object.keys(summary).sort()).toEqual(
    [
      ...publicFields,
      ...(status === "Cancelled" ? ["cancellationReason", "demoContact"] : []),
    ].sort(),
  );
  for (const line of summary.lines) {
    expect(Object.keys(line).sort()).toEqual(["name", "quantity", "subtotalCRC", "unitCRC"]);
    const item = page.getByRole("listitem").filter({ hasText: line.name });
    await expect(item.getByText(line.name, { exact: true })).toBeVisible();
    await expect(
      item.getByText(`${line.quantity} × ${crc(line.unitCRC)}`, { exact: false }),
    ).toBeVisible();
    await expect(item.getByText(crc(line.subtotalCRC), { exact: true })).toBeVisible();
  }
  const main = page.locator("main");
  await expect(main.getByText(crc(summary.totalCRC), { exact: true }).last()).toBeVisible();
  await expect(main.getByText(summary.pickupNumber, { exact: false }).first()).toBeVisible();
  await expect(
    main.getByText(costaRica.format(new Date(summary.submittedAt)), { exact: false }).first(),
  ).toBeVisible();
  await expect(
    main.getByText(costaRica.format(new Date(summary.checkedAt ?? "")), { exact: false }).last(),
  ).toBeVisible();
  await expect(page.getByText(summary.guidance, { exact: true }).first()).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Order progress" }).getByRole("status"),
  ).toContainText(summary.guidance);
  const body = await page.locator("main").innerText();
  expect(/Ticket history|Received at checkout|recorded by (Luis|Elena)/i.test(body)).toBe(false);
  expect(JSON.stringify(summary).includes(token)).toBe(false);
  if (status === "Received" || status === "Preparing") expect(summary.guidance).toMatch(/wait/i);
  if (status === "Ready") {
    expect(summary.guidance).toContain(summary.pickupNumber);
    expect(summary.guidance).toMatch(/pickup|counter/i);
  }
  if (status === "Collected" || status === "Cancelled") {
    expect(summary.guidance).not.toMatch(/collect at|pay at collection/i);
    expect(body).not.toMatch(/collect at|pay at collection/i);
  }
  return summary;
}
