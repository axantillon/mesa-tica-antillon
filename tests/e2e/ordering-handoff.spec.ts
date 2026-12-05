import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { APIRequestContext, Page } from "@playwright/test";

import type { Accepted, AcceptedLine, GuestSummary, Status } from "../../src/ordering/types.ts";
import { test, expect, chooseLunch, placeAndCapture } from "../support/browser-shift.ts";
import { closedTime } from "../support/shift.ts";

type StaffRow = { id: string; pickupNumber: string; status: Status };
type StaffDetail = StaffRow & {
  submittedAt: string;
  lines: AcceptedLine[];
  totalCRC: number;
  revision: number;
  history: { revision: number; status: Status; occurredAt: string; source: string }[];
};

async function staffLogin(
  request: APIRequestContext,
  origin: string,
  root: string,
  login: "luis" | "elena",
) {
  const file = readFileSync(join(root, ".local", "staff-accounts.txt"), "utf8");
  const password = file
    .split("\n")
    .find((line) => line.startsWith(`${login}: `))
    ?.split(": ")[1];
  if (!password) throw new Error("Isolated employee credentials unavailable");
  const result = await request.post(origin + "/api/staff/session", {
    headers: { Origin: origin },
    data: { login, password },
  });
  expect(result.status()).toBe(200);
  const { sessionId } = await result.json();
  expect(typeof sessionId).toBe("string");
  return sessionId as string;
}

async function kitchen(
  request: APIRequestContext,
  origin: string,
  accepted: Accepted,
  status: Status,
) {
  const response = await request.get(origin + "/api/staff/orders?filter=All");
  expect(response.status()).toBe(200);
  const queue = await response.json();
  expect(queue.filter).toBe("All");
  expect(Number.isFinite(Date.parse(queue.checkedAt))).toBe(true);
  const rows = (queue.rows as StaffRow[]).filter(
    (row) => row.pickupNumber === accepted.summary.pickupNumber,
  );
  expect(rows).toHaveLength(1);
  expect(rows[0].status).toBe(status);
  const detailResponse = await request.get(`${origin}/api/staff/orders/${rows[0].id}`);
  expect(detailResponse.status()).toBe(200);
  const detail: StaffDetail = await detailResponse.json();
  expect(detail.submittedAt).toBe(accepted.summary.submittedAt);
  expect(detail.lines).toEqual(accepted.summary.lines);
  expect(detail.totalCRC).toBe(accepted.summary.totalCRC);
  expect(detail.history.filter((event) => event.revision === 0)).toEqual([
    expect.objectContaining({
      revision: 0,
      status: "Received",
      occurredAt: accepted.summary.submittedAt,
      source: "checkout",
    }),
  ]);
  expect(detail.status).toBe(status);
  const serialized = JSON.stringify([queue, detail]);
  expect(
    /trackingToken|trackingUrl|attemptSecret|attemptDigest|checkoutDigest/i.test(serialized),
  ).toBe(false);
  expect(serialized.includes(new URL(accepted.trackingUrl).hash.slice(1))).toBe(false);
  return detail;
}

async function advance(
  request: APIRequestContext,
  origin: string,
  id: string,
  sessionId: string,
  expectedRevision: number,
  target: Status,
) {
  const result = await request.post(`${origin}/api/staff/orders/${id}/changes`, {
    headers: { Origin: origin },
    data: {
      sessionId,
      expectedRevision,
      target,
      ...(target === "Cancelled" && {
        reason: "The kitchen closed unexpectedly.",
        confirmed: true,
      }),
    },
  });
  expect(result.status()).toBe(200);
}

async function progress(page: Page, origin: string, accepted: Accepted, status: Status) {
  const token = new URL(accepted.trackingUrl).hash.slice(1);
  const response = await page.request.get(origin + "/api/tracking", {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toMatch(/no-store/);
  const summary: GuestSummary = await response.json();
  expect(summary.pickupNumber).toBe(accepted.summary.pickupNumber);
  expect(summary.submittedAt).toBe(accepted.summary.submittedAt);
  expect(summary.lines).toEqual(accepted.summary.lines);
  expect(summary.totalCRC).toBe(accepted.summary.totalCRC);
  expect(summary.status).toBe(status);
  expect(Object.keys(summary).sort()).toEqual(
    [
      "checkedAt",
      "guidance",
      "lines",
      "pickupNumber",
      "status",
      "submittedAt",
      "totalCRC",
      ...(status === "Cancelled" ? ["cancellationReason", "demoContact"] : []),
    ].sort(),
  );
  return summary;
}

test("T033 · authorized All and ticket comparison after receipt, advance and menu change", async ({
  page,
  browser,
  origin,
  shift,
}) => {
  test.skip(process.env.MESA_HANDOFF_STAFF !== "1", "Enable when Staff routes are available.");
  const staff = await browser.newContext();
  try {
    const session = await staffLogin(staff.request, origin, shift.root, "luis");
    await chooseLunch(page, origin);
    const accepted = await placeAndCapture(page);
    const ticket = await kitchen(staff.request, origin, accepted, "Received");
    await advance(staff.request, origin, ticket.id, session, 0, "Preparing");
    await kitchen(staff.request, origin, accepted, "Preparing");
    shift.setPrice("chicken-casado", 4650);
    const updated = await kitchen(staff.request, origin, accepted, "Preparing");
    expect(updated.history).toHaveLength(2);
    expect(updated.revision).toBe(1);
  } finally {
    await staff.close();
  }
});

test("T034 · actual private links, separate repeat order, post-close recovery and read-only receipt return", async ({
  page,
  browser,
  origin,
  shift,
}) => {
  test.skip(
    process.env.MESA_HANDOFF_TRACKING !== "1",
    "Enable when Staff and Tracking routes are available.",
  );
  const staff = await browser.newContext();
  const visitor = await browser.newContext();
  try {
    const session = await staffLogin(staff.request, origin, shift.root, "elena");
    await chooseLunch(page, origin);
    const first = await placeAndCapture(page);
    const receiptUrl = page.url();
    await chooseLunch(page, origin);
    const second = await placeAndCapture(page);
    expect(first.trackingUrl === second.trackingUrl).toBe(false);
    const guest = await visitor.newPage();
    for (const accepted of [first, second]) {
      const response = guest.waitForResponse((result) => result.url() === origin + "/api/tracking");
      const document = await guest.goto(accepted.trackingUrl);
      expect(document?.status()).toBe(200);
      expect((await response).status()).toBe(200);
      await progress(guest, origin, accepted, "Received");
      const invalid = await guest.request.get(origin + "/api/tracking", {
        headers: { Authorization: `Bearer ${accepted.summary.pickupNumber}` },
      });
      expect(invalid.status()).toBe(401);
      const failure = await invalid.json();
      expect("pickupNumber" in failure).toBe(false);
    }
    const ticket = await kitchen(staff.request, origin, first, "Received");
    await advance(staff.request, origin, ticket.id, session, 0, "Preparing");
    await progress(guest, origin, first, "Preparing");
    await advance(staff.request, origin, ticket.id, session, 1, "Ready");
    const secondTicket = await kitchen(staff.request, origin, second, "Received");
    shift.setClock(closedTime);
    const ready = await progress(guest, origin, first, "Ready");
    expect(ready.guidance).toContain(first.summary.pickupNumber);
    const current = page.waitForResponse((response) => response.url() === origin + "/api/tracking");
    await page.goto(receiptUrl);
    expect((await current).status()).toBe(200);
    await expect(page.getByText("Ready", { exact: true })).toBeVisible();
    await advance(staff.request, origin, ticket.id, session, 2, "Collected");
    await advance(staff.request, origin, secondTicket.id, session, 0, "Cancelled");
    const frozen = shift.snapshot();
    const collected = await progress(guest, origin, first, "Collected");
    const cancelled = await progress(guest, origin, second, "Cancelled");
    expect(collected.guidance).not.toMatch(/pay|collect at/i);
    expect(cancelled.guidance).not.toMatch(/pay|collect at/i);
    expect(cancelled.cancellationReason).toBe("The kitchen closed unexpectedly.");
    await page.route("**/api/tracking", (route) => route.abort(), { times: 1 });
    await page.reload();
    await expect(page.getByText("Last known status · Ready")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Collected", { exact: true })).toBeVisible();
    expect(shift.snapshot()).toEqual(frozen);
  } finally {
    await staff.close();
    await visitor.close();
  }
});

test("T034 · an accepted attempt advanced to Ready after close recovers current progress", async ({
  page,
  browser,
  origin,
  shift,
}) => {
  test.skip(
    process.env.MESA_HANDOFF_TRACKING !== "1",
    "Enable when Staff and Tracking routes are available.",
  );
  const staff = await browser.newContext();
  try {
    const session = await staffLogin(staff.request, origin, shift.root, "luis");
    await chooseLunch(page, origin);
    let accepted: Accepted | undefined;
    await page.route(
      "**/api/checkout",
      async (route) => {
        const response = await route.fetch();
        accepted = (await response.json()) as Accepted;
        await route.abort("connectionreset");
      },
      { times: 1 },
    );
    await page.getByRole("button", { name: "Place order" }).click();
    await expect(page.getByRole("heading", { name: "Pending order" })).toBeVisible();
    if (!accepted || accepted.outcome !== "accepted")
      throw new Error("Expected committed acceptance");
    const ticket = await kitchen(staff.request, origin, accepted, "Received");
    shift.setClock(closedTime);
    await advance(staff.request, origin, ticket.id, session, 0, "Preparing");
    await advance(staff.request, origin, ticket.id, session, 1, "Ready");
    const before = shift.snapshot();
    await page.getByRole("button", { name: "Check order" }).click();
    await expect(
      page.getByRole("heading", { name: `Order ${accepted.summary.pickupNumber}` }),
    ).toBeVisible();
    await expect(page.getByText("Ready", { exact: true })).toBeVisible();
    expect(
      (await page.getByRole("link", { name: "View progress" }).getAttribute("href")) ===
        accepted.trackingUrl,
    ).toBe(true);
    await progress(page, origin, accepted, "Ready");
    expect(shift.snapshot()).toEqual(before);
  } finally {
    await staff.close();
  }
});
