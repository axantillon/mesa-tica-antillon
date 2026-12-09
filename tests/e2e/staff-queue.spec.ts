import type { Filter, QueueSnapshot } from "../../src/staff/types.ts";
import { test, expect, reply } from "../support/browser-shift.ts";
import {
  apiSignIn,
  authenticate,
  directChange,
  dropOnce,
  holdOnce,
  rowFor,
} from "../support/staff-browser.ts";
import { fixture, ticketState } from "../support/staff-route.ts";

test("empty, failure, stale and delayed filter replies each have distinct results", async ({
  page,
  origin,
  shift,
}) => {
  await apiSignIn(page.context(), origin, shift, "luis");
  const first = await holdOnce(page, "**/api/staff/orders?filter=Active", "request");
  await page.goto(origin + "/staff");
  await first.captured;
  await expect(page.getByText("Loading queue…")).toBeVisible();
  await expect(page.getByText("No active orders.")).toHaveCount(0);
  shift.detach();
  first.release();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(page.getByText("Last checked", { exact: false })).toHaveCount(0);
  shift.reattach();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("No active orders.")).toBeVisible();
  await page.getByLabel("Queue filter").selectOption("All");
  await expect(page.getByText("No orders in All.")).toBeVisible();
  const stamp = page.locator(".staff-check time");
  const initial = await stamp.getAttribute("datetime");
  shift.setClock("2026-12-04T18:01:00.000Z");
  await expect(stamp).not.toHaveAttribute("datetime", initial ?? "");
  const time = await stamp.getAttribute("datetime");
  const failing = async (route: Parameters<typeof reply>[0]) =>
    reply(route, { error: "Unavailable" }, 503);
  await page.route("**/api/staff/orders?filter=All", failing);
  await expect(
    page.getByText("Information may be out of date.", { exact: false }).first(),
  ).toBeVisible();
  await expect(stamp).toHaveAttribute("datetime", time ?? "");
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.getByRole("button", { name: "Check again" })).toBeVisible();
  await page.unroute("**/api/staff/orders?filter=All", failing);
  await page.getByRole("button", { name: "Check again" }).click();
  await expect(page.getByRole("button", { name: "Check again" })).toHaveCount(0);

  const old = await holdOnce(page, "**/api/staff/orders?filter=Ready", "response");
  await page.getByLabel("Queue filter").selectOption("Ready");
  await old.captured;
  const id = fixture(shift, "Ready");
  const number = String(ticketState(shift, id).order?.pickup_number);
  shift.setClock("2026-12-04T18:02:00.000Z");
  await page.getByLabel("Queue filter").selectOption("All");
  await expect(rowFor(page, number, "Ready")).toBeVisible();
  await page.getByLabel("Queue filter").selectOption("Ready");
  await expect(rowFor(page, number, "Ready")).toBeVisible();
  old.release();
  await old.finished;
  await expect(rowFor(page, number, "Ready")).toHaveCount(1);
  await expect(stamp).toHaveAttribute("datetime", "2026-12-04T18:02:00.000Z");
});

test("seven filters preserve sorted ticket identity and focus while a coworker moves rows", async ({
  page,
  browser,
  origin,
  shift,
}) => {
  const first = fixture(shift, "Received", "2026-12-03T18:00:00.000Z", "99");
  const lower = fixture(shift, "Ready", undefined, "2");
  const upper = fixture(shift, "Ready", undefined, "10");
  const focusNext = fixture(shift, "Ready", undefined, "11");
  const prepare = fixture(shift, "Preparing");
  const collected = fixture(shift, "Collected");
  const cancelled = fixture(shift, "Cancelled");
  const coworker = await browser.newContext();
  try {
    const elena = await apiSignIn(coworker, origin, shift, "elena");
    await page.goto(origin + "/staff");
    const login = page.getByRole("textbox", { name: "Staff login", exact: true });
    const password = page.getByLabel("Password", { exact: true });
    await login.fill("invalid");
    await password.fill("invalid");
    await password.press("Enter");
    await expect(page.getByText("Check your staff login and password.")).toBeVisible();
    await expect(login).toHaveAttribute("aria-invalid", "true");
    await expect(password).toHaveValue("");
    await authenticate(page, shift, "luis");
    await expect(page.getByRole("heading", { name: "Kitchen queue" })).toBeFocused();
    const byFilter: Record<Filter, string[]> = {
      Active: [first, lower, upper, focusNext, prepare],
      All: [first, lower, upper, focusNext, prepare, collected, cancelled],
      Received: [first],
      Preparing: [prepare],
      Ready: [lower, upper, focusNext],
      Collected: [collected],
      Cancelled: [cancelled],
    };
    const filter = page.getByLabel("Queue filter");
    for (const [label, members] of Object.entries(byFilter)) {
      await filter.selectOption(label);
      const list = page.getByRole("list", { name: label + " orders", exact: true });
      await expect(list.getByRole("link")).toHaveCount(members.length);
      const response = await page.request.get(`${origin}/api/staff/orders?filter=${label}`);
      expect(response.status()).toBe(200);
      const payload: QueueSnapshot = await response.json();
      expect(new Set(payload.rows.map((row) => row.id))).toEqual(new Set(members));
      expect(payload.rows).toHaveLength(members.length);
      if (label === "Ready")
        expect(payload.rows.map((row) => row.pickupNumber)).toEqual(["2", "10", "11"]);
      if (label === "Active" || label === "All") expect(payload.rows[0].id).toBe(first);
    }

    await filter.selectOption("Ready");
    const second = rowFor(page, "10", "Ready");
    await second.focus();
    const scrollBefore = await page.evaluate(() => window.scrollY);
    expect((await directChange(coworker, origin, lower, elena, 2, "Collected")).status()).toBe(200);
    await expect(rowFor(page, "2", "Ready")).toHaveCount(0);
    await expect(second).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore);

    expect((await directChange(coworker, origin, upper, elena, 2, "Collected")).status()).toBe(200);
    await expect(rowFor(page, "11", "Ready")).toBeFocused();
    await expect(page.getByText("The focused ticket left this filter.")).toBeVisible();
    expect((await directChange(coworker, origin, prepare, elena, 1, "Ready")).status()).toBe(200);
    const enrolled = String(ticketState(shift, prepare).order?.pickup_number);
    await expect(rowFor(page, enrolled, "Ready")).toHaveCount(1);
    await expect(rowFor(page, "11", "Ready")).toBeFocused();

    shift.run("UPDATE employees SET enabled=0 WHERE id='luis'");
    await expect(page.getByRole("heading", { name: "Staff sign-in" })).toBeVisible();
    await expect(page.getByText("An authorized staff account is required.")).toBeVisible();
    await expect(rowFor(page, "11", "Ready")).toHaveCount(0);
    await expect(page.getByText("Last checked", { exact: false })).toHaveCount(0);
  } finally {
    await coworker.close();
  }
});

test("a returning queue fences the older read and hides the loaded list during unconfirmed sign-out", async ({
  page,
  origin,
  shift,
}) => {
  const match = fixture(shift, "Ready");
  const number = String(ticketState(shift, match).order?.pickup_number);
  await apiSignIn(page.context(), origin, shift, "luis");
  await page.goto(origin + "/staff?filter=Ready");
  await expect(rowFor(page, number, "Ready")).toBeVisible();
  const pending = await holdOnce(page, "**/api/staff/orders?filter=Ready", "response");
  await pending.captured;
  await rowFor(page, number, "Ready").click();
  await expect(page.getByRole("heading", { name: `Order ${number}` })).toBeVisible();
  const newerId = fixture(shift, "Ready");
  const newer = String(ticketState(shift, newerId).order?.pickup_number);
  shift.setClock("2026-12-04T18:01:00.000Z");
  await page.goBack();
  await expect(rowFor(page, number, "Ready")).toBeFocused();
  await expect(rowFor(page, newer, "Ready")).toHaveCount(1);
  pending.release();
  await pending.finished;
  await expect(rowFor(page, newer, "Ready")).toBeVisible();
  await expect(page.locator(".staff-check time")).toHaveAttribute(
    "datetime",
    "2026-12-04T18:01:00.000Z",
  );

  const lost = await dropOnce(page, "**/api/staff/sign-out", false);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await lost.until;
  await expect(page.getByText("Sign-out is unconfirmed. Retry sign-out.")).toBeVisible();
  await expect(rowFor(page, newer, "Ready")).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("Sign-out is unconfirmed. Retry sign-out.")).toBeVisible();
  await expect(rowFor(page, newer, "Ready")).toHaveCount(0);
  await page.getByRole("button", { name: "Retry sign-out" }).click();
  await expect(page.getByRole("heading", { name: "Staff sign-in" })).toBeVisible();
});
