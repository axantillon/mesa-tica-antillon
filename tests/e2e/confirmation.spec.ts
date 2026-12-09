import AxeBuilder from "@axe-core/playwright";

import type { Accepted } from "../../src/ordering/types.ts";
import {
  test,
  expect,
  chooseLunch,
  deferred,
  placeAndCapture,
  progressReply,
  reply,
  watchCheckout,
} from "../support/browser-shift.ts";

test("saved receipt and full link survive reload, back, clipboard success and focused manual fallback", async ({
  page,
  origin,
  context,
  shift,
}) => {
  const seen = await watchCheckout(page);
  await chooseLunch(page, origin);
  const accepted = await placeAndCapture(page);
  expect((await new AxeBuilder({ page }).analyze()).violations.map((item) => item.id)).toEqual([]);
  const link = page.getByRole("link", { name: "View progress" });
  expect((await link.getAttribute("href")) === accepted.trackingUrl).toBe(true);
  const token = new URL(accepted.trackingUrl).hash.slice(1);
  let reads = 0;
  await page.route("**/api/tracking", (route) => {
    expect((route.request().headers().authorization ?? "") === `Bearer ${token}`).toBe(true);
    expect(new URL(route.request().url()).search).toBe("");
    reads++;
    return reply(route, progressReply(accepted, "Received", reads));
  });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy tracking link" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Link copied" })).toBeVisible();
  const copyMatches = await page.evaluate(
    async (expected) => (await navigator.clipboard.readText()) === expected,
    accepted.trackingUrl,
  );
  expect(copyMatches).toBe(true);
  await page.evaluate(() => {
    Object.defineProperty(navigator.clipboard, "writeText", {
      value: () => Promise.reject(new DOMException("denied", "NotAllowedError")),
      configurable: true,
    });
  });
  await page.getByRole("button", { name: "Copy tracking link" }).click();
  const manual = page.getByRole("textbox", { name: "Private tracking link" });
  await expect(manual).toHaveAccessibleDescription(/copy the selected link/i);
  await expect(manual).toBeFocused();
  const fullySelected = () =>
    manual.evaluate(
      (element) =>
        element instanceof HTMLInputElement &&
        element.readOnly &&
        element.selectionStart === 0 &&
        element.selectionEnd === element.value.length,
    );
  expect(await fullySelected()).toBe(true);
  expect((await manual.inputValue()) === accepted.trackingUrl).toBe(true);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.getByText(/Last checked/)).toBeVisible();
  await expect(manual).toBeFocused();
  expect(await fullySelected()).toBe(true);
  await page.reload();
  await expect(page.getByText(/Last checked/)).toBeVisible();
  await page
    .getByRole("navigation", { name: "Ordering" })
    .getByRole("link", { name: /^Cart [\d,]+ items?$/ })
    .click();
  await expect(page.getByText("Your cart is empty.")).toBeVisible();
  await page.goBack();
  await expect(link).toBeVisible();
  expect((await link.getAttribute("href")) === accepted.trackingUrl).toBe(true);
  await expect.poll(() => reads).toBeGreaterThanOrEqual(2);
  expect(seen.posts).toBe(1);
  expect(shift.snapshot().orders).toHaveLength(1);
});

test("failed pre-send save leaves review editable; failed receipt save leaves proof and pending recovery", async ({
  page,
  context,
  origin,
  shift,
}) => {
  await context.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      const mode = sessionStorage.getItem("mesa-test-storage-fault");
      if ((mode === "pending" && value.pending) || (mode === "receipt" && value.latestReceipt))
        throw new DOMException("Controlled failure", "QuotaExceededError");
      return put.call(this, value, key);
    };
  });
  await chooseLunch(page, origin);
  const seen = await watchCheckout(page);
  await page.evaluate(() => sessionStorage.setItem("mesa-test-storage-fault", "pending"));
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByText(/Your order was not sent/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Place order" })).toBeEnabled();
  expect(seen.posts).toBe(0);
  expect(shift.snapshot().orders).toHaveLength(0);

  await page.evaluate(() => sessionStorage.setItem("mesa-test-storage-fault", "receipt"));
  const accepted = await placeAndCapture(page);
  await expect(page.getByText("Save this private link before leaving.")).toBeVisible();
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy tracking link" }).click();
  await expect(page.getByText("Link copied", { exact: true })).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(navigator.clipboard, "writeText", {
      value: () => Promise.reject(new Error("denied")),
    });
  });
  await page.getByRole("button", { name: "Copy tracking link" }).click();
  const manual = page.getByRole("textbox", { name: "Private tracking link" });
  await expect(manual).toBeFocused();
  expect((await manual.inputValue()) === accepted.trackingUrl).toBe(true);
  await page.evaluate(() => sessionStorage.removeItem("mesa-test-storage-fault"));
  await page.getByRole("link", { name: "Recover and save this confirmation" }).click();
  await expect(page.getByRole("heading", { name: "Pending order" })).toBeVisible();
  await page.getByRole("button", { name: "Check order" }).click();
  await expect(
    page.getByRole("heading", { name: `Order ${accepted.summary.pickupNumber}` }),
  ).toBeVisible();
  expect(
    (await page.getByRole("link", { name: "View progress" }).getAttribute("href")) ===
      accepted.trackingUrl,
  ).toBe(true);
  await page.route("**/api/tracking", (route) =>
    reply(route, progressReply(accepted, "Received", 5)),
  );
  await page.reload();
  await expect(page.getByText(/Last checked/)).toBeVisible();
  await page
    .getByRole("navigation", { name: "Ordering" })
    .getByRole("link", { name: /^Cart [\d,]+ items?$/ })
    .click();
  await expect(page.getByText("Your cart is empty.")).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: `Order ${accepted.summary.pickupNumber}` }),
  ).toBeVisible();
  expect(seen.posts).toBe(1);
  expect(shift.snapshot().orders).toHaveLength(1);
});

test("late accepted response leaves a newer cart and saved receipt intact", async ({
  page,
  context,
  origin,
  shift,
}) => {
  const older = await context.newPage();
  await chooseLunch(older, origin);
  const hold = deferred();
  let result: Accepted | undefined;
  await older.route("**/api/checkout", async (route) => {
    const response = await route.fetch();
    result = (await response.json()) as Accepted;
    await hold.until;
    await route.fulfill({ response });
  });
  await older.getByRole("button", { name: "Place order" }).click();
  await expect.poll(() => Boolean(result)).toBe(true);
  await page.goto(origin + "/cart");
  await page.getByRole("button", { name: "Check order" }).click();
  await expect(page.getByText("Order total", { exact: true })).toBeVisible();
  const receiptUrl = page.url();
  await page.goto(origin);
  await page.getByRole("button", { name: "Add Garden salad" }).click();
  await page
    .getByRole("navigation", { name: "Ordering" })
    .getByRole("link", { name: /^Cart [\d,]+ items?$/ })
    .click();
  await expect(page.getByLabel("Quantity for Garden salad")).toHaveValue("1");
  hold.release();
  await expect(older.getByText(/Your cart changed/)).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Quantity for Garden salad")).toHaveValue("1");
  await page.goto(receiptUrl);
  await expect(page.getByText("Order total", { exact: true })).toBeVisible();
  expect(shift.snapshot().orders).toHaveLength(1);
});
