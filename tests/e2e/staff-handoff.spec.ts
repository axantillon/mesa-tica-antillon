import { test, expect, reply } from "../support/browser-shift.ts";
import { lunch } from "../support/shift.ts";
import {
  apiSignIn,
  changeButton,
  detailPath,
  detailUrl,
  directChange,
  holdOnce,
  readDetail,
  rowFor,
  statusLabel,
} from "../support/staff-browser.ts";
import { fixture, ticketState } from "../support/staff-route.ts";

test("inspection, stale Ready and competing collection preserve the correct meal and newest history", async ({
  page,
  browser,
  origin,
  shift,
}) => {
  await page.setViewportSize({ width: 1050, height: 620 });
  for (let index = 0; index < 14; index++) fixture(shift, "Ready", "2026-12-03T18:00:00.000Z");
  const match = fixture(shift, "Ready");
  const differentMeal = {
    ...lunch,
    rows: lunch.rows.map((line, index) => {
      const quantity = index + 1;
      return { ...line, quantity, subtotalCRC: line.unitCRC * quantity };
    }),
    totalCRC: 6500,
  };
  const lookalike = fixture(shift, "Ready", undefined, undefined, differentMeal);
  for (let index = 0; index < 8; index++) fixture(shift, "Ready");
  const mismatch = fixture(shift, "Ready");
  const numbers = [match, lookalike, mismatch].map((id) =>
    String(ticketState(shift, id).order?.pickup_number),
  );
  const [number, other, outdated] = numbers;
  const coworker = await browser.newContext();
  const luis = await apiSignIn(page.context(), origin, shift, "luis");
  const elena = await apiSignIn(coworker, origin, shift, "elena");
  try {
    await page.goto(origin + "/staff?filter=Ready");
    const otherBefore = ticketState(shift, lookalike);
    await expect(rowFor(page, number, "Ready")).toHaveAccessibleDescription(
      /2 × Chicken casado.*1 × Iced tea/,
    );
    await expect(rowFor(page, other, "Ready")).toHaveAccessibleDescription(
      /1 × Chicken casado.*2 × Iced tea/,
    );
    await rowFor(page, other, "Ready").press("Enter");
    await expect(page.getByRole("heading", { name: `Order ${other}` })).toBeFocused();
    await expect(page.getByText("1 × Chicken casado", { exact: true })).toBeVisible();
    await expect(page.getByText("2 × Iced tea", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Back to Ready queue" }).click();
    await expect(rowFor(page, other, "Ready")).toBeFocused();
    expect(ticketState(shift, lookalike)).toEqual(otherBefore);

    await rowFor(page, outdated, "Ready").click();
    await expect(statusLabel(page)).toHaveText("Ready");
    const path = "**" + detailPath(mismatch);
    const failing = async (route: Parameters<typeof reply>[0]) =>
      reply(route, { error: "Unavailable" }, 503);
    await page.route(path, failing);
    await expect(changeButton(page, outdated, "Collected")).toBeDisabled();
    await expect(page.getByLabel("Last known ticket status")).toHaveText("Ready");
    const warning = page.locator(".staff-read-warning");
    await expect(warning.getByRole("status")).toContainText(
      /Hold the meal if handoff is still pending/,
    );
    await expect(warning.getByRole("button", { name: "Check again" })).toBeVisible();
    expect(
      (
        await directChange(coworker, origin, mismatch, elena, 2, "Cancelled", "Equipment failed.")
      ).status(),
    ).toBe(200);
    await page.unroute(path, failing);
    await page.getByRole("button", { name: "Check again" }).click();
    await expect(statusLabel(page)).toHaveText("Cancelled");
    await expect(changeButton(page, outdated, "Collected")).toHaveCount(0);
    await page.getByRole("link", { name: "Back to Ready queue" }).click();
    const chosen = rowFor(page, number, "Ready");
    await chosen.scrollIntoViewIfNeeded();
    const position = (await chosen.boundingBox())?.y ?? -1;
    await chosen.click();
    await expect(statusLabel(page)).toHaveText("Ready");

    const old = await holdOnce(page, "**" + detailPath(match), "response");
    await old.captured;
    await expect(page.getByText("2 × Chicken casado")).toBeVisible();
    await expect(page.getByText("1 × Iced tea")).toBeVisible();
    // The prepared contents and presented number match before the simulated handoff.
    expect((await readDetail(page.context(), origin, match)).sessionId === luis).toBe(true);
    shift.setClock("2026-12-04T18:01:00.000Z");
    await changeButton(page, number, "Collected").click();
    await expect(statusLabel(page)).toHaveText("Collected");
    old.release();
    await old.finished;
    await expect(statusLabel(page)).toHaveText("Collected");
    await expect(page.getByText("Collected · Luis", { exact: true })).toHaveCount(1);
    await expect(page.locator(".staff-check time")).toHaveAttribute(
      "datetime",
      "2026-12-04T18:01:00.000Z",
    );
    await page.getByRole("link", { name: "Back to Ready queue" }).click();
    await expect(rowFor(page, other, "Ready")).toBeFocused();
    await expect(page.getByText("The ticket you opened left this filter.")).toBeVisible();
    expect(ticketState(shift, lookalike)).toEqual(otherBefore);
    expect(
      Math.abs(((await rowFor(page, other, "Ready").boundingBox())?.y ?? -1) - position),
    ).toBeLessThanOrEqual(2);
    const filter = page.getByLabel("Queue filter");
    await filter.focus();
    await filter.selectOption("Collected");
    await expect(rowFor(page, number, "Collected")).toHaveCount(1);
    await expect(filter).toBeFocused();
    await filter.selectOption("Active");
    await expect(rowFor(page, number, "Collected")).toHaveCount(0);
  } finally {
    await coworker.close();
  }
});

test("late acknowledgement can announce Ready while the coworker's Collected detail stays current", async ({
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
    await expect(statusLabel(page)).toHaveText("Preparing");
    const held = await holdOnce(page, "**" + detailPath(id) + "/changes", "response");
    await changeButton(page, number, "Ready").click();
    await held.captured;
    shift.setClock("2026-12-04T18:01:00.000Z");
    expect((await directChange(coworker, origin, id, elena, 2, "Collected")).status()).toBe(200);
    await expect(statusLabel(page)).toHaveText("Collected");
    held.release();
    await held.finished;
    await expect(page.getByText(`Mark Ready recorded for order ${number}.`)).toBeVisible();
    await expect(statusLabel(page)).toHaveText("Collected");
    await expect(changeButton(page, number, "Collected")).toHaveCount(0);
    await expect(page.getByText("Collected · Elena", { exact: true })).toBeVisible();
    await expect(page.locator(".staff-check time")).toHaveAttribute(
      "datetime",
      "2026-12-04T18:01:00.000Z",
    );
  } finally {
    await coworker.close();
  }
});
