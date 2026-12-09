import type { BrowserContext, Page, Route } from "@playwright/test";

import type { Accepted, Status } from "../../src/ordering/types.ts";
import { actionLabel } from "../../src/staff/change-action.ts";
import type { QueueSnapshot, StaffDetail } from "../../src/staff/types.ts";
import { chooseLunch, deferred, expect, placeAndCapture } from "./browser-shift.ts";
import { staffCredentials } from "./shift.ts";
import type { Shift } from "./shift.ts";
import type { Login } from "./staff-route.ts";

export const queuePath = "/api/staff/orders";
export const detailPath = (id: string) => `${queuePath}/${id}`;
export const detailUrl = (origin: string, id: string) =>
  `${origin}/staff/orders/${id}?filter=Ready`;

export const statusLabel = (page: Page) => page.getByLabel(/^(Current|Last known) ticket status$/);
export const rowFor = (page: Page, number: string, status: Status) =>
  page.getByRole("link", { name: `Order ${number}, ${status}`, exact: true });
export const changeButton = (page: Page, number: string, status: Status) =>
  page.getByRole("button", {
    name:
      status === "Cancelled"
        ? `Cancel order ${number}`
        : `${actionLabel(status)} for order ${number}`,
    exact: true,
  });
export const checkButton = (page: Page) =>
  page.getByRole("button", { name: "Check ticket and history", exact: true });

export async function authenticate(page: Page, shift: Shift, employee: Login) {
  const credential = staffCredentials(shift, employee);
  await page.getByRole("heading", { name: "Staff sign-in" }).waitFor();
  await page.getByLabel("Staff login").fill(credential.login);
  await page.getByLabel("Password").fill(credential.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

export async function signIn(page: Page, origin: string, shift: Shift, employee: Login) {
  await page.goto(origin + "/staff");
  await authenticate(page, shift, employee);
  await expect(page.getByLabel("Queue filter")).toHaveValue("Active");
  await expect(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
}

export async function apiSignIn(
  context: BrowserContext,
  origin: string,
  shift: Shift,
  employee: Login,
) {
  const reply = await context.request.post(origin + "/api/staff/session", {
    headers: { Origin: origin },
    data: staffCredentials(shift, employee),
  });
  expect(reply.status()).toBe(200);
  const result = await reply.json();
  return String(result.sessionId);
}

export async function readDetail(
  context: BrowserContext,
  origin: string,
  id: string,
): Promise<StaffDetail> {
  const result = await context.request.get(origin + detailPath(id));
  expect(result.status()).toBe(200);
  return result.json();
}

export async function directChange(
  context: BrowserContext,
  origin: string,
  id: string,
  sessionId: string,
  expectedRevision: number,
  target: Status,
  reason?: string,
) {
  return context.request.post(origin + detailPath(id) + "/changes", {
    headers: { Origin: origin },
    data: {
      sessionId,
      expectedRevision,
      target,
      ...(reason === undefined ? {} : { reason, confirmed: true }),
    },
  });
}

export async function kitchen(
  context: BrowserContext,
  origin: string,
  accepted: Accepted,
  status: Status,
  checkoutCredential?: string,
) {
  const response = await context.request.get(origin + queuePath + "?filter=All");
  expect(response.status(), "A complete authorized All read is required for kitchen receipt").toBe(
    200,
  );
  const snapshot: QueueSnapshot = await response.json();
  expect(snapshot.filter).toBe("All");
  expect(Number.isFinite(Date.parse(snapshot.checkedAt))).toBe(true);
  const rows = snapshot.rows.filter((row) => row.pickupNumber === accepted.summary.pickupNumber);
  expect(
    rows,
    "A successful All response must contain this pickup number exactly once",
  ).toHaveLength(1);
  const [row] = rows;
  expect(snapshot.rows.filter((candidate) => candidate.id === row.id)).toHaveLength(1);
  expect(row.status).toBe(status);
  const detail = await readDetail(context, origin, row.id);
  expect(detail.status).toBe(status);
  expect(detail.pickupNumber).toBe(accepted.summary.pickupNumber);
  expect(detail.submittedAt).toBe(accepted.summary.submittedAt);
  expect(detail.lines).toEqual(accepted.summary.lines);
  expect(detail.totalCRC).toBe(accepted.summary.totalCRC);
  expect(detail.history.filter((event) => event.revision === 0)).toEqual([
    expect.objectContaining({
      status: "Received",
      occurredAt: accepted.summary.submittedAt,
      source: "checkout",
    }),
  ]);
  const serialized = JSON.stringify([snapshot, detail]);
  expect(
    /trackingToken|trackingUrl|attemptSecret|attemptDigest|checkoutDigest/i.test(serialized),
  ).toBe(false);
  expect(serialized.includes(new URL(accepted.trackingUrl).hash.slice(1))).toBe(false);
  if (checkoutCredential) expect(serialized.includes(checkoutCredential)).toBe(false);
  return detail;
}

export async function orderMeal(
  page: Page,
  origin: string,
  quantities?: { chicken: number; tea: number },
) {
  await chooseLunch(page, origin, quantities);
  return placeAndCapture(page);
}

/** Release a selected real response or request after another observation. */
export async function holdOnce(page: Page, pattern: string, phase: "request" | "response") {
  const captured = deferred();
  const release = deferred();
  const finished = deferred();
  await page.route(
    pattern,
    async (route) => {
      try {
        if (phase === "request") {
          captured.release();
          await release.until;
          const response = await route.fetch();
          await route.fulfill({ response });
        } else {
          const response = await route.fetch();
          captured.release();
          await release.until;
          await route.fulfill({ response });
        }
      } catch {
        // The app may already have aborted a fenced or timed-out request.
      } finally {
        finished.release();
      }
    },
    { times: 1 },
  );
  return { captured: captured.until, release: release.release, finished: finished.until };
}

export async function dropOnce(page: Page, pattern: string, afterCommit: boolean) {
  const dropped = deferred();
  await page.route(
    pattern,
    async (route: Route) => {
      if (afterCommit) await route.fetch();
      await route.abort("connectionreset");
      dropped.release();
    },
    { times: 1 },
  );
  return dropped;
}

export function observeTicketRequests(page: Page, id: string) {
  const counts = { reads: 0, writes: 0 };
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path === detailPath(id) && request.method() === "GET") counts.reads++;
    if (path === detailPath(id) + "/changes" && request.method() === "POST") counts.writes++;
  });
  return counts;
}
