import { test, expect, reply } from "../support/browser-shift.ts";
import {
  apiSignIn,
  authenticate,
  changeButton,
  detailPath,
  detailUrl,
  directChange,
  dropOnce,
  holdOnce,
  statusLabel,
} from "../support/staff-browser.ts";
import { fixture, ticketState } from "../support/staff-route.ts";

const reason = "  Equipment failed.\nThe kitchen cannot finish the meal.  ";
const input = (page: Parameters<typeof authenticate>[0]) => page.getByLabel("Reason for the guest");

test("cancellation retains the original decision through a coworker's update and requires a fresh confirmation", async ({
  page,
  browser,
  origin,
  shift,
}) => {
  const id = fixture(shift, "Preparing");
  const number = String(ticketState(shift, id).order?.pickup_number);
  const coworker = await browser.newContext();
  try {
    await apiSignIn(page.context(), origin, shift, "luis");
    const elena = await apiSignIn(coworker, origin, shift, "elena");
    await page.goto(detailUrl(origin, id));
    const cancel = changeButton(page, number, "Cancelled");
    const confirm = page.getByRole("button", { name: `Confirm cancellation for order ${number}` });
    const initial = ticketState(shift, id);

    await cancel.click();
    const dialog = page.getByRole("dialog", { name: `Cancel order ${number}` });
    await expect(dialog).toHaveAccessibleDescription(
      /tracking page will show Cancelled and the reason/,
    );
    await expect(input(page)).toBeFocused();
    await confirm.click();
    await expect(page.getByText("Enter a reason for the guest.")).toBeVisible();
    await expect(input(page)).toHaveAttribute("aria-invalid", "true");
    await expect(input(page)).toHaveAccessibleDescription("Enter a reason for the guest.");
    await input(page).fill(reason);
    await input(page).press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(cancel).toBeFocused();
    expect(ticketState(shift, id)).toEqual(initial);
    await cancel.click();
    await expect(input(page)).toHaveValue(reason);
    const draftCaret = await input(page).evaluate((element: HTMLTextAreaElement) => {
      element.setSelectionRange(6, 6);
      return element.selectionStart;
    });
    expect((await directChange(coworker, origin, id, elena, 1, "Ready")).status()).toBe(200);
    await expect(statusLabel(page)).toHaveText("Ready");
    await expect(input(page)).toBeFocused();
    expect(
      await input(page).evaluate((element: HTMLTextAreaElement) => element.selectionStart),
    ).toBe(draftCaret);
    const observed = page.waitForResponse(
      (response) => new URL(response.url()).pathname === detailPath(id) + "/changes",
    );
    await confirm.click();
    const conflict = await observed;
    expect(conflict.status()).toBe(409);
    expect(conflict.request().postDataJSON().expectedRevision).toBe(1);
    await expect(page.getByText(/conflicted with another change/)).toBeVisible();
    expect(ticketState(shift, id).history).toHaveLength(3);
    expect(ticketState(shift, id).history.at(-1)?.employee_id).toBe("elena");

    await cancel.click();
    await expect(input(page)).toHaveValue(reason);
    const newPost = page.waitForRequest(
      (request) => new URL(request.url()).pathname === detailPath(id) + "/changes",
    );
    await confirm.click();
    expect((await newPost).postDataJSON().expectedRevision).toBe(2);
    await expect(statusLabel(page)).toHaveText("Cancelled");
    expect(ticketState(shift, id).history.at(-1)?.reason).toBe(reason);
    await expect(cancel).toHaveCount(0);
  } finally {
    await coworker.close();
  }
});

test("expiry while offline hides draft and old read; only the original employee and fresh history restore text", async ({
  page,
  origin,
  shift,
}) => {
  const id = fixture(shift, "Preparing");
  const second = fixture(shift, "Preparing");
  const number = String(ticketState(shift, id).order?.pickup_number);
  const other = String(ticketState(shift, second).order?.pickup_number);
  await page.clock.install();
  await apiSignIn(page.context(), origin, shift, "luis");
  shift.run("UPDATE staff_sessions SET expires_at='2026-12-04T18:00:30.000Z'");
  await page.goto(detailUrl(origin, id));
  await changeButton(page, number, "Cancelled").click();
  await input(page).fill(reason);
  const held = await holdOnce(page, "**" + detailPath(id), "response");
  await page.clock.fastForward(2100);
  await held.captured;
  await page.context().setOffline(true);
  await page.clock.fastForward(31_000);
  await expect(page.getByRole("heading", { name: "Staff sign-in" })).toBeVisible();
  await expect(page.getByText("Your staff sign-in expired. Sign in to continue.")).toBeVisible();
  held.release();
  await held.finished;
  await expect(input(page)).toHaveCount(0);
  expect((await page.locator("body").ariaSnapshot()).includes("Equipment failed")).toBe(false);
  await page.context().setOffline(false);
  const failure = async (route: Parameters<typeof reply>[0]) =>
    reply(route, { error: "Unavailable" }, 503);
  await page.route("**" + detailPath(id), failure);
  shift.setClock("2026-12-04T18:01:00.000Z");
  await authenticate(page, shift, "luis");
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(page.getByRole("heading", { name: `Order ${number}` })).toHaveCount(0);
  expect((await page.locator("body").ariaSnapshot()).includes("Equipment failed")).toBe(false);
  await page.unroute("**" + detailPath(id), failure);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Ticket history" })).toBeVisible();
  await changeButton(page, number, "Cancelled").click();
  await expect(input(page)).toHaveValue(reason);
  await input(page).press("Escape");
  await page.goto(detailUrl(origin, second));
  await changeButton(page, other, "Cancelled").click();
  await expect(input(page)).toHaveValue("");

  await apiSignIn(page.context(), origin, shift, "elena");
  await page.goto(detailUrl(origin, id));
  await changeButton(page, number, "Cancelled").click();
  await expect(input(page)).toHaveValue("");
  expect(ticketState(shift, id).history).toHaveLength(2);
});

test("same-cookie employee switch hides the first draft and rejects its captured action", async ({
  page,
  origin,
  shift,
}) => {
  const id = fixture(shift, "Preparing");
  const number = String(ticketState(shift, id).order?.pickup_number);
  const sharedTab = await page.context().newPage();
  await apiSignIn(page.context(), origin, shift, "luis");
  await page.goto(detailUrl(origin, id));
  await changeButton(page, number, "Cancelled").click();
  await input(page).fill(reason);
  await apiSignIn(sharedTab.context(), origin, shift, "elena");
  await expect(input(page)).toHaveCount(0);
  expect((await page.locator("body").ariaSnapshot()).includes("Equipment failed")).toBe(false);
  await expect(statusLabel(page)).toHaveText("Preparing");

  await apiSignIn(page.context(), origin, shift, "luis");
  await page.reload();
  await changeButton(page, number, "Cancelled").click();
  await expect(input(page)).toHaveValue(reason);
  const idBefore = ticketState(shift, id);
  // Freeze scheduled GETs so the original chosen revision reaches the server with the replacement cookie.
  const hold = await holdOnce(page, "**" + detailPath(id), "response");
  await hold.captured;
  await apiSignIn(sharedTab.context(), origin, shift, "elena");
  const denied = page.waitForResponse(
    (response) => new URL(response.url()).pathname === detailPath(id) + "/changes",
  );
  await page.getByRole("button", { name: `Confirm cancellation for order ${number}` }).click();
  expect((await denied).status()).toBe(403);
  hold.release();
  await hold.finished;
  await expect(page.getByRole("heading", { name: "Staff sign-in" })).toBeVisible();
  await expect(input(page)).toHaveCount(0);
  expect(ticketState(shift, id)).toEqual(idBefore);
});

test("explicit sign-out closes tabs during a lost acknowledgement and can be retried", async ({
  page,
  origin,
  shift,
}) => {
  const id = fixture(shift, "Ready");
  const number = String(ticketState(shift, id).order?.pickup_number);
  await apiSignIn(page.context(), origin, shift, "luis");
  const second = await page.context().newPage();
  await second.goto(origin + "/staff");
  await expect(second.getByRole("link", { name: `Order ${number}, Ready` })).toBeVisible();
  await page.goto(origin + "/staff");
  await page.getByRole("link", { name: `Order ${number}, Ready` }).click();
  await changeButton(page, number, "Cancelled").click();
  await input(page).fill(reason);
  await input(page).press("Escape");
  const cookies = await page.context().cookies();
  const cookie = cookies.find((part) => part.name === "mesa_staff");
  expect(Boolean(cookie)).toBe(true);
  const dropped = await dropOnce(page, "**/api/staff/sign-out", true);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await dropped.until;
  await expect(page.getByText("Sign-out is unconfirmed. Retry sign-out.")).toBeVisible();
  await expect(page.getByRole("heading", { name: `Order ${number}` })).toHaveCount(0);
  await expect(second.getByRole("link", { name: `Order ${number}, Ready` })).toHaveCount(0);
  await page.getByRole("button", { name: "Retry sign-out" }).click();
  await expect(page.getByText("Signed out.", { exact: true })).toBeVisible();
  const old = await page.request.get(origin + detailPath(id), {
    headers: { Cookie: `${cookie?.name}=${cookie?.value}` },
  });
  expect(old.status()).toBe(401);
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Staff sign-in" })).toBeVisible();
  expect((await page.locator("body").ariaSnapshot()).includes("Equipment failed")).toBe(false);
});

test("a failed refresh retains authorized text when tab storage is unavailable", async ({
  page,
  origin,
  shift,
}) => {
  const id = fixture(shift, "Preparing");
  const number = String(ticketState(shift, id).order?.pickup_number);
  await apiSignIn(page.context(), origin, shift, "luis");
  await page.addInitScript(() => {
    Object.defineProperty(window, "sessionStorage", {
      get: () => {
        throw new DOMException("Storage unavailable");
      },
    });
  });
  await page.goto(detailUrl(origin, id));
  await changeButton(page, number, "Cancelled").click();
  await input(page).fill(reason);
  await expect(page.getByText(/only while this staff view is open and authorized/)).toBeVisible();
  await page.route("**" + detailPath(id), (route) => reply(route, { error: "Unavailable" }, 503));
  await expect(
    page.getByRole("button", { name: `Confirm cancellation for order ${number}` }),
  ).toBeDisabled();
  await expect(input(page)).toHaveValue(reason);
  await input(page).press("Escape");
  await page.unroute("**" + detailPath(id));
  await page.getByRole("button", { name: "Check again" }).click();
  await changeButton(page, number, "Cancelled").click();
  await expect(input(page)).toHaveValue(reason);
  expect(ticketState(shift, id).history).toHaveLength(2);
});

test("an accepted cancellation reply arriving after the known deadline leaves the protected view locked", async ({
  page,
  origin,
  shift,
}) => {
  const id = fixture(shift, "Preparing");
  const number = String(ticketState(shift, id).order?.pickup_number);
  await page.clock.install();
  await apiSignIn(page.context(), origin, shift, "luis");
  shift.run("UPDATE staff_sessions SET expires_at='2026-12-04T18:00:20.000Z'");
  await page.goto(detailUrl(origin, id));
  await changeButton(page, number, "Cancelled").click();
  await input(page).fill(reason);
  const held = await holdOnce(page, "**" + detailPath(id) + "/changes", "response");
  await page.getByRole("button", { name: `Confirm cancellation for order ${number}` }).click();
  await held.captured;
  expect(ticketState(shift, id).history.at(-1)?.status).toBe("Cancelled");
  await page.context().setOffline(true);
  await page.clock.fastForward(21_000);
  await expect(page.getByRole("heading", { name: "Staff sign-in" })).toBeVisible();
  held.release();
  await held.finished;
  await expect(page.getByRole("heading", { name: `Order ${number}` })).toHaveCount(0);
  await expect(page.getByText("Last checked", { exact: false })).toHaveCount(0);
  expect((await page.locator("body").ariaSnapshot()).includes("Equipment failed")).toBe(false);
  await page.context().setOffline(false);
  shift.setClock("2026-12-04T18:01:00.000Z");
  await authenticate(page, shift, "luis");
  await expect(statusLabel(page)).toHaveText("Cancelled");
  await expect(input(page)).toHaveCount(0);
  expect(
    ticketState(shift, id).history.filter((event) => event.status === "Cancelled"),
  ).toHaveLength(1);
});
