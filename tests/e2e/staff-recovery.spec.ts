import { test, expect, deferred, reply } from "../support/browser-shift.ts";
import {
  apiSignIn,
  authenticate,
  changeButton,
  checkButton,
  detailPath,
  detailUrl,
  directChange,
  dropOnce,
  observeTicketRequests,
  statusLabel,
} from "../support/staff-browser.ts";
import { fixture, ticketState } from "../support/staff-route.ts";

const reason = "The kitchen equipment failed.";

for (const winner of ["luis", "elena"] as const) {
  test(`lost Ready acknowledgement identifies ${winner} from the first event after the choice`, async ({
    page,
    browser,
    origin,
    shift,
  }) => {
    const id = fixture(shift, "Preparing");
    const number = String(ticketState(shift, id).order?.pickup_number);
    const context = await browser.newContext();
    try {
      await apiSignIn(page.context(), origin, shift, "luis");
      const elena = await apiSignIn(context, origin, shift, "elena");
      const coworker = await context.newPage();
      await Promise.all([page.goto(detailUrl(origin, id)), coworker.goto(detailUrl(origin, id))]);
      await expect(statusLabel(page)).toHaveText("Preparing");
      await expect(statusLabel(coworker)).toHaveText("Preparing");
      const counts = observeTicketRequests(page, id);
      const failing = (route: Parameters<typeof reply>[0]) =>
        reply(route, { error: "Unavailable" }, 503);
      await page.route("**" + detailPath(id), failing);
      await page.route(
        "**" + detailPath(id) + "/changes",
        async (route) => {
          if (winner === "elena") {
            expect((await directChange(context, origin, id, elena, 1, "Ready")).status()).toBe(200);
          }
          await route.fetch();
          await route.abort("connectionreset");
        },
        { times: 1 },
      );
      await changeButton(page, number, "Ready").click();
      await expect(page.getByText(/result of Mark Ready.*uncertain/).last()).toBeVisible();
      await expect(changeButton(page, number, "Ready")).toBeDisabled();
      await expect(statusLabel(coworker)).toHaveText("Ready");
      if (winner === "elena") {
        await changeButton(coworker, number, "Collected").click();
        await expect(statusLabel(coworker)).toHaveText("Collected");
      }
      const before = ticketState(shift, id);
      const reads = counts.reads;
      await checkButton(page).click();
      await expect(page.getByRole("button", { name: "Check again", exact: true })).toBeVisible();
      await page.unroute("**" + detailPath(id), failing);
      await page.route(
        "**" + detailPath(id),
        async (route) => {
          const result = await route.fetch();
          const detail = await result.json();
          await reply(route, { ...detail, history: detail.history.slice(0, -1) });
        },
        { times: 1 },
      );
      const incomplete = page.waitForResponse(
        (response) => new URL(response.url()).pathname === detailPath(id),
      );
      await checkButton(page).click();
      await incomplete;
      await expect(page.getByRole("button", { name: "Check again", exact: true })).toBeVisible();
      await expect(page.getByText(/result of Mark Ready.*uncertain/).last()).toBeVisible();
      await checkButton(page).click();
      const actor = winner === "luis" ? "Luis" : "Elena";
      await expect(
        page.getByText(new RegExp(`changed to Ready, recorded by ${actor} at.*Costa Rica`)).last(),
      ).toBeVisible();
      await expect(statusLabel(page)).toHaveText(winner === "luis" ? "Ready" : "Collected");
      await checkButton(page).click();
      await expect.poll(() => counts.reads).toBeGreaterThanOrEqual(reads + 4);
      expect(counts.writes).toBe(1);
      expect(ticketState(shift, id)).toEqual(before);
    } finally {
      await context.close();
    }
  });
}

test("lost committed collection is reconciled through same-tab reauthentication without a second POST", async ({
  page,
  origin,
  shift,
}) => {
  const id = fixture(shift, "Ready");
  const number = String(ticketState(shift, id).order?.pickup_number);
  await apiSignIn(page.context(), origin, shift, "luis");
  await page.goto(detailUrl(origin, id));
  await expect(statusLabel(page)).toHaveText("Ready");
  const counts = observeTicketRequests(page, id);
  const lost = await dropOnce(page, "**" + detailPath(id) + "/changes", true);
  // The simulated handoff is complete at this point.
  await changeButton(page, number, "Collected").click();
  await lost.until;
  await expect(
    page.getByText(/was handed over. Check whether collection was recorded/).last(),
  ).toBeVisible();
  const after = ticketState(shift, id);
  expect(after.history.at(-1)?.status).toBe("Collected");
  expect(after.history.at(-1)?.employee_id).toBe("luis");
  shift.run("DELETE FROM staff_sessions");
  await checkButton(page).click();
  await expect(page.getByRole("heading", { name: "Staff sign-in" })).toBeVisible();
  await expect(
    page.getByText("Sign in with your staff account to open this ticket and check its history."),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Accepted meal" })).toHaveCount(0);
  await expect(page.getByText(/was handed over/)).toHaveCount(0);
  await authenticate(page, shift, "luis");
  await expect(
    page.getByText(/changed to Collected, recorded by Luis at.*Costa Rica/).last(),
  ).toBeVisible();
  await expect(statusLabel(page)).toHaveText("Collected");
  await checkButton(page).click();
  expect(counts.writes).toBe(1);
  expect(ticketState(shift, id)).toEqual(after);
});

test("collection held before delivery can be absent as of the read and can later only conflict", async ({
  page,
  origin,
  shift,
}) => {
  const id = fixture(shift, "Ready");
  const number = String(ticketState(shift, id).order?.pickup_number);
  await apiSignIn(page.context(), origin, shift, "luis");
  await page.goto(detailUrl(origin, id));
  await expect(statusLabel(page)).toHaveText("Ready");
  const counts = observeTicketRequests(page, id);
  const captured = deferred();
  const sendOriginal = deferred();
  let result: number | undefined;
  await page.route(
    "**" + detailPath(id) + "/changes",
    async (route) => {
      const original = route.request();
      await route.abort("connectionreset");
      captured.release();
      await sendOriginal.until;
      const delivered = await page.request.post(original.url(), {
        headers: { Origin: origin },
        data: original.postDataJSON(),
      });
      result = delivered.status();
    },
    { times: 1 },
  );
  try {
    const before = ticketState(shift, id);
    // The meal has already been handed over. This control only records that fact.
    await changeButton(page, number, "Collected").click();
    await captured.until;
    await expect(checkButton(page)).toBeVisible();
    await checkButton(page).click();
    await expect(
      page.getByText(/Collection has yet to appear.*as of the check/).last(),
    ).toBeVisible();
    expect(ticketState(shift, id)).toEqual(before);
    expect(counts.writes).toBe(1);
    await changeButton(page, number, "Collected").click();
    await expect(statusLabel(page)).toHaveText("Collected");
    sendOriginal.release();
    await expect.poll(() => result).toBe(409);
    expect(counts.writes).toBe(2);
    expect(
      ticketState(shift, id).history.filter((event) => event.status === "Collected"),
    ).toHaveLength(1);
    await expect(page.locator(".staff-workspace")).not.toContainText(
      /hand over another|request payment|pay at collection/i,
    );
  } finally {
    sendOriginal.release();
  }
});

for (const lost of [false, true]) {
  test(`coworker cancellation after handoff reaches the operator with ${lost ? "a lost reply" : "a delivered conflict"}`, async ({
    page,
    browser,
    origin,
    shift,
  }) => {
    const id = fixture(shift, "Ready");
    const number = String(ticketState(shift, id).order?.pickup_number);
    const coworker = await browser.newContext();
    try {
      await apiSignIn(page.context(), origin, shift, "luis");
      const elena = await apiSignIn(coworker, origin, shift, "elena");
      await page.goto(detailUrl(origin, id));
      const counts = observeTicketRequests(page, id);
      await page.route(
        "**" + detailPath(id) + "/changes",
        async (route) => {
          expect(
            (await directChange(coworker, origin, id, elena, 2, "Cancelled", reason)).status(),
          ).toBe(200);
          const result = await route.fetch();
          expect(result.status()).toBe(409);
          if (lost) await route.abort("connectionreset");
          else await route.fulfill({ response: result });
        },
        { times: 1 },
      );
      // Luis matched the order and handed over the meal before Elena's cancellation committed.
      await changeButton(page, number, "Collected").click();
      if (lost) {
        await expect(checkButton(page)).toBeVisible();
        await checkButton(page).click();
      }
      await expect(
        page.getByText(new RegExp(`order ${number} is Cancelled.*shift operator`)).last(),
      ).toBeVisible();
      await expect(statusLabel(page)).toHaveText("Cancelled");
      await expect(page.getByText("Cancelled · Elena", { exact: true })).toBeVisible();
      await expect(page.getByText(reason, { exact: true })).toBeVisible();
      const state = ticketState(shift, id);
      expect(state.history).toHaveLength(4);
      expect(state.history.at(-1)?.reason).toBe(reason);
      expect(counts.writes).toBe(1);
      await expect(page.locator(".staff-workspace")).not.toContainText(
        /hand over another|request payment|pay at collection/i,
      );
    } finally {
      await coworker.close();
    }
  });
}
