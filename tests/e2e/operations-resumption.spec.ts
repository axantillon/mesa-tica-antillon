import { existsSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import type { Page, Request } from "@playwright/test";

import type { Accepted } from "../../src/ordering/types.ts";
import { localTime } from "../../src/staff/format.ts";
import type { QueueSnapshot } from "../../src/staff/types.ts";
import { chooseLunch, expect, reply, test } from "../support/browser-shift.ts";
import { operatorCommand, record } from "../support/operations.ts";
import { startShift } from "../support/shift.ts";
import {
  changeButton,
  detailUrl,
  kitchen,
  orderMeal,
  queuePath,
  readDetail,
  rowFor,
  signIn,
  statusLabel,
} from "../support/staff-browser.ts";
import { openOriginal, verifyGuest } from "../support/staff-tracking.ts";

const allPath = queuePath + "?filter=All";
const checked = (page: Page) => page.locator(".staff-check time");
const isAll = (request: Request, origin: string) =>
  request.method() === "GET" && request.url() === origin + allPath;

async function commitWithoutReply(page: Page, origin: string): Promise<Accepted> {
  let accepted: Accepted | undefined;
  await chooseLunch(page, origin);
  await page.route(
    "**/api/checkout",
    async (route) => {
      const committed = await route.fetch();
      expect(committed.status()).toBe(200);
      accepted = (await committed.json()) as Accepted;
      await route.abort("connectionreset");
    },
    { times: 1 },
  );
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByRole("heading", { name: "Pending order" })).toBeVisible();
  if (!accepted || accepted.outcome !== "accepted") throw new Error("Checkout did not commit");
  return accepted;
}

async function verifyUnavailableAttempt(page: Page, origin: string) {
  for (const [action, path, operation] of [
    ["Check order", "/api/checkout/outcome", "check"],
    ["Retry safely", "/api/checkout", "retry"],
  ]) {
    const pending = page.waitForResponse(origin + path);
    const button = page.getByRole("button", { name: action, exact: true });
    await button.focus();
    await page.keyboard.press("Enter");
    expect((await pending).status()).toBe(503);
    const recovery = page.getByRole("region", { name: "Order recovery" });
    await expect(recovery.getByRole("status")).toContainText(
      `The ${operation} didn’t confirm a decision.`,
    );
    await expect(page.getByRole("heading", { name: "Pending order" })).toBeVisible();
    await expect(page.getByText("2 × ₡4,500")).toBeVisible();
    await expect(page.getByText("1 × ₡1,000")).toBeVisible();
    await expect(page.locator(".total")).toContainText("₡10,000");
  }
}

async function postReceiptRead(queue: Page, origin: string) {
  const request = queue.waitForRequest((entry) => isAll(entry, origin));
  const response = queue.waitForResponse((entry) => isAll(entry.request(), origin));
  await queue.getByLabel("Queue filter").selectOption("All");
  const [started, finished] = await Promise.all([request, response]);
  expect(finished.request() === started).toBe(true);
  return finished;
}

for (const fault of ["restart", "missing", "empty", "omitted receipt", "failed All"] as const) {
  test(`operator resumption · ${fault}`, async ({ browser, page, shift }) => {
    test.setTimeout(75_000);
    const staff = await browser.newContext();
    const counter = await browser.newContext();
    const visitor = await browser.newContext();
    let service = await startShift(shift, 0, { launcher: true });
    const { origin, port } = service;
    try {
      const original = await commitWithoutReply(page, origin);
      const prep = await staff.newPage();
      const queue = await counter.newPage();
      const tracking = await visitor.newPage();
      await signIn(prep, origin, shift, "luis");
      await signIn(queue, origin, shift, "elena");
      const ticket = await kitchen(staff, origin, original, "Received");
      const number = ticket.pickupNumber;
      shift.setClock("2026-12-04T18:01:00.000Z");
      await prep.goto(detailUrl(origin, ticket.id));
      await changeButton(prep, number, "Preparing").click();
      await expect(statusLabel(prep)).toHaveText("Preparing");
      const before = await readDetail(staff, origin, ticket.id);
      await openOriginal(tracking, original);
      const initialTracking = await verifyGuest(tracking, origin, original, "Preparing");
      await queue.getByLabel("Queue filter").selectOption("All");
      await expect(rowFor(queue, number, "Preparing")).toBeVisible();
      const lastGood = await checked(queue).getAttribute("datetime");
      const intact = shift.snapshot();

      if (fault === "restart" || fault === "missing" || fault === "empty") {
        shift.setClock("2026-12-04T18:02:00.000Z");
        await service.stop();
        if (fault === "restart") {
          await expect(async () => fetch(origin + "/api/menu")).rejects.toThrow();
          await expect(queue.getByRole("button", { name: "Check again" })).toBeVisible();
        } else {
          const badPath = join(shift.root, "unusable.sqlite");
          if (fault === "empty") writeFileSync(badPath, "");
          const diagnostic = fault === "empty" ? /empty or uninitialized/ : /file is missing/;
          const status = operatorCommand(shift, "db:status", [], badPath);
          expect(status.status).toBe(1);
          expect(status.stderr).toMatch(diagnostic);
          const repeat = operatorCommand(shift, "db:init", [], badPath);
          expect(repeat.status).toBe(1);
          expect(repeat.stderr).toMatch(diagnostic);
          service = await startShift(shift, port, { path: badPath, launcher: true });
          expect(service.output()).toMatch(diagnostic);
          expect((await page.request.get(origin + "/api/menu")).status()).toBe(503);
          const unavailableMenu = await visitor.newPage();
          await unavailableMenu.goto(origin);
          await expect(
            unavailableMenu.getByText("Ordering is unavailable right now.", { exact: false }),
          ).toBeVisible();
          await expect(unavailableMenu.getByRole("button", { name: /^Add / })).toHaveCount(0);
          const initialFailure = await counter.newPage();
          await initialFailure.goto(origin + "/staff?filter=All");
          await expect(initialFailure.getByRole("button", { name: "Try again" })).toBeVisible();
          await expect(checked(initialFailure)).toHaveCount(0);
          expect((await counter.request.get(origin + allPath)).status()).toBe(503);
          await verifyUnavailableAttempt(page, origin);
          const unavailableLink = await visitor.newPage();
          await openOriginal(unavailableLink, original);
          await expect(unavailableLink.getByRole("status")).toContainText(
            "Updates are unavailable",
          );
          await expect(queue.getByRole("button", { name: "Check again" })).toBeVisible();
          if (fault === "empty") expect(statSync(badPath).size).toBe(0);
          else expect(existsSync(badPath)).toBe(false);
          await service.stop();
        }
        await expect(rowFor(queue, number, "Preparing")).toBeVisible();
        await expect(checked(queue)).toHaveAttribute("datetime", lastGood ?? "");
        expect(shift.snapshot()).toEqual(intact);
        shift.setClock("2026-12-04T18:03:00.000Z");
        service = await startShift(shift, port, { launcher: true });
      } else {
        shift.setClock("2026-12-04T18:03:00.000Z");
      }

      expect(await readDetail(staff, origin, ticket.id)).toEqual({
        ...before,
        checkedAt: "2026-12-04T18:03:00.000Z",
      });
      await page.getByRole("button", { name: "Check order" }).click();
      await expect(page.getByRole("heading", { name: `Order ${number}` })).toBeVisible();
      expect(
        (await page.getByRole("link", { name: "View progress" }).getAttribute("href")) ===
          original.trackingUrl,
      ).toBe(true);
      await kitchen(staff, origin, original, "Preparing");
      const reopened = await visitor.newPage();
      await openOriginal(reopened, original);
      const reconciled = await verifyGuest(reopened, origin, original, "Preparing");

      shift.setClock("2026-12-04T18:04:00.000Z");
      await prep.goto(detailUrl(origin, ticket.id));
      await changeButton(prep, number, "Ready").click();
      const ready = await verifyGuest(reopened, origin, original, "Ready");
      shift.setClock("2026-12-04T18:05:00.000Z");
      const handoff = await counter.newPage();
      await handoff.goto(detailUrl(origin, ticket.id));
      await expect(statusLabel(handoff)).toHaveText("Ready");
      // The counter employee matches the number and hands over this meal before recording collection.
      await changeButton(handoff, number, "Collected").click();
      const collected = await verifyGuest(reopened, origin, original, "Collected");
      const final = await kitchen(counter, origin, original, "Collected");
      expect(
        final.history.map(({ status, employeeName, occurredAt }) => [
          status,
          employeeName,
          occurredAt,
        ]),
      ).toEqual([
        ["Received", null, original.summary.submittedAt],
        ["Preparing", "Luis", "2026-12-04T18:01:00.000Z"],
        ["Ready", "Luis", "2026-12-04T18:04:00.000Z"],
        ["Collected", "Elena", "2026-12-04T18:05:00.000Z"],
      ]);
      record(fault + " · original", {
        number,
        submitted: localTime(final.submittedAt),
        lines: final.lines,
        totalCRC: final.totalCRC,
        history: final.history.map(({ status, employeeName, occurredAt }) => [
          status,
          employeeName,
          localTime(occurredAt),
        ]),
        originalLinkMatched: true,
        trackingChecks: [initialTracking, reconciled, ready, collected].map(
          ({ status, checkedAt }) => [status, localTime(checkedAt!)],
        ),
      });

      await queue.getByLabel("Queue filter").selectOption("Received");
      await expect(queue.getByText("No orders match the Received filter.")).toBeVisible();
      shift.setClock("2026-12-04T18:06:00.000Z");
      const freshPage = await visitor.newPage();
      const fresh = await orderMeal(freshPage, origin, { chicken: 1, tea: 2 });
      const receiptTime = localTime(fresh.summary.submittedAt);
      expect(fresh.summary.pickupNumber).not.toBe(number);
      expect(fresh.trackingUrl === original.trackingUrl).toBe(false);
      const split = fault === "omitted receipt" || fault === "failed All";
      if (split) {
        await queue.route("**/api/staff/orders?filter=All", async (route) => {
          if (fault === "failed All") {
            await reply(route, { error: "Unavailable" }, 503);
            return;
          }
          const current = await route.fetch();
          const snapshot: QueueSnapshot = await current.json();
          await reply(route, {
            ...snapshot,
            rows: snapshot.rows.filter((row) => row.pickupNumber !== fresh.summary.pickupNumber),
          });
        });
      }

      shift.setClock("2026-12-04T18:07:00.000Z");
      const read = await postReceiptRead(queue, origin);
      if (fault === "failed All") {
        expect(read.status()).toBe(503);
        await expect(queue.getByRole("button", { name: "Try again" })).toBeVisible();
      } else {
        expect(read.status()).toBe(200);
        const all: QueueSnapshot = await read.json();
        expect(all.filter).toBe("All");
        expect(all.checkedAt).toBe("2026-12-04T18:07:00.000Z");
        expect(
          all.rows
            .filter(({ pickupNumber }) => pickupNumber === number)
            .map(({ status }) => status),
        ).toEqual(["Collected"]);
        expect(
          all.rows
            .filter(({ pickupNumber }) => pickupNumber === fresh.summary.pickupNumber)
            .map(({ status }) => status),
        ).toEqual(fault === "omitted receipt" ? [] : ["Received"]);
      }
      if (split) {
        await queue.unroute("**/api/staff/orders?filter=All");
        // Reconcile the same receipt, with no new checkout.
        const again = queue.waitForResponse(
          (entry) => isAll(entry.request(), origin) && entry.ok(),
        );
        const refresh = queue.getByRole("button", { name: "Try again" });
        if (fault === "failed All") await refresh.click();
        await expect(rowFor(queue, fresh.summary.pickupNumber, "Received")).toBeVisible();
        expect((await again).status()).toBe(200);
      } else {
        await expect(rowFor(queue, fresh.summary.pickupNumber, "Received")).toHaveCount(1);
        await expect(rowFor(queue, number, "Collected")).toHaveCount(1);
      }
      expect(shift.snapshot().orders).toHaveLength(2);
      record(fault + " · new checkout", {
        number: fresh.summary.pickupNumber,
        receiptRenderedAtServerClock: receiptTime,
        allStartedAfterReceiptAtServerClock: localTime("2026-12-04T18:07:00.000Z"),
        status: read.status(),
        finding:
          fault === "omitted receipt"
            ? "ticket missing from this read"
            : fault === "failed All"
              ? "kitchen visibility unknown"
              : "Received exactly once, original still Collected",
        reconciledSameReceipt: split,
      });
    } finally {
      await service.stop();
      await Promise.all([staff.close(), counter.close(), visitor.close()]);
    }
  });
}
