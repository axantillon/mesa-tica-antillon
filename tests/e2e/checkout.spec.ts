import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";

import { test, expect, chooseLunch, deferred, placeAndCapture } from "../support/browser-shift.ts";
import { closedTime, lateTime, openingTime } from "../support/shift.ts";

test("review writes nothing and accepted receipt matches every reviewed line by pickup number", async ({
  page,
  origin,
  shift,
}) => {
  shift.setClock(openingTime);
  // Keep the confirmation request observable while its document is held.
  await page.route("**/ordering-assets/manifest.json", (route) => route.abort());
  await chooseLunch(page, origin);
  const reviewed = await page
    .getByRole("list", { name: "Meal" })
    .getByRole("listitem")
    .allTextContents();
  expect(reviewed).toEqual(["Chicken casado2 × ₡4,500₡9,000", "Iced tea1 × ₡1,000₡1,000"]);
  await expect(page.getByText("₡10,000", { exact: true })).toBeVisible();
  expect(Object.values(shift.snapshot()).map((rows) => rows.length)).toEqual([0, 0, 0, 0]);
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await expect(page.getByText(/delivery fee|service fee|contact information/i)).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations.map((item) => item.id)).toEqual([]);
  const checkout = deferred();
  let confirmationUrl: string | undefined;
  await page.route(
    (url) => url.pathname === "/confirmation",
    async (route) => {
      confirmationUrl = route.request().url();
      // A 204 leaves the review document visible after checkout settles.
      await route.fulfill({ status: 204 });
    },
    { times: 1 },
  );
  const place = placeAndCapture(page, checkout.until);
  try {
    await expect(page.getByText("Placing your order…", { exact: true })).toBeVisible();
    checkout.release();
    await expect.poll(() => Boolean(confirmationUrl)).toBe(true);
    await expect(page.getByRole("link", { name: "Cart 0 items" })).toBeAttached();
    await expect(page.getByText(/Your cart changed/)).toHaveCount(0);
    await expect(page.getByText("₡10,000", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Place order", exact: true })).toBeDisabled();
  } finally {
    checkout.release();
  }
  if (!confirmationUrl) throw new Error("Checkout did not open a confirmation.");
  await page.goto(confirmationUrl + "#receipt-heading");
  const accepted = await place;
  expect(
    await page.getByRole("list", { name: "Meal" }).getByRole("listitem").allTextContents(),
  ).toEqual(reviewed);
  await expect(
    page.getByRole("heading", { name: `Order ${accepted.summary.pickupNumber}` }),
  ).toBeFocused();
  const snapshot = shift.snapshot();
  const stored = snapshot.orders.filter(
    (order) => order.pickup_number === accepted.summary.pickupNumber,
  );
  expect(stored).toHaveLength(1);
  expect([
    stored[0].total_crc,
    stored[0].submitted_at,
    stored[0].status,
    stored[0].revision,
  ]).toEqual([10000, openingTime, "Received", 0]);
  expect(
    snapshot.order_lines.map((line) => [
      line.name,
      line.quantity,
      line.unit_crc,
      line.subtotal_crc,
    ]),
  ).toEqual(
    accepted.summary.lines.map((line) => [
      line.name,
      line.quantity,
      line.unitCRC,
      line.subtotalCRC,
    ]),
  );
  expect(snapshot.order_events.map((event) => [event.status, event.revision])).toEqual([
    ["Received", 0],
  ]);
  await expect(page.getByRole("link", { name: "View progress" })).toBeVisible();
  await page
    .getByRole("navigation", { name: "Ordering" })
    .getByRole("link", { name: /^Cart [\d,]+ items?$/ })
    .click();
  await expect(page.getByText("Your cart is empty.")).toBeVisible();
});

for (const [label, chicken, tea, total] of [
  ["increase", 4600, 1000, "₡10,200"],
  ["decrease", 4400, 1000, "₡9,800"],
  ["same total with two changes", 4600, 800, "₡10,000"],
] as const) {
  test(`review across price ${label}`, async ({ page, origin, shift }) => {
    await chooseLunch(page, origin);
    shift.setPrice("chicken-casado", chicken);
    shift.setPrice("iced-tea", tea);
    await page.getByRole("button", { name: "Place order" }).click();
    await expect(page.getByRole("heading", { name: "Order not placed" })).toBeFocused();
    await expect(page.locator(".total")).toContainText(total);
    const correction = page.locator(".notice").filter({ hasText: "Order not placed" });
    await expect(correction).toContainText(`₡4,500 → ₡${chicken.toLocaleString("en-US")}`);
    if (tea === 800) {
      await expect(correction).toContainText("₡1,000 → ₡800");
      await expect(page.getByText("Subtotal ₡9,200")).toBeVisible();
    }
    await correction.getByRole("link", { name: "Chicken casado" }).click();
    const corrected = page
      .getByRole("listitem")
      .filter({ has: page.getByRole("heading", { name: "Chicken casado" }) });
    await expect(corrected).toBeFocused();
    await expect(corrected.getByText("Price updated")).toBeVisible();
    expect(shift.snapshot().orders).toHaveLength(0);
    await expect(page.getByRole("button", { name: "Place order" })).toHaveCount(0);
    await page.getByRole("button", { name: "Review order" }).click();
    await expect(page.locator(".total")).toContainText(total);
    await placeAndCapture(page);
    expect(shift.snapshot().checkout_decisions).toHaveLength(2);
  });
}

test("removed, renamed and sold-out choices are identified with quantities preserved", async ({
  page,
  origin,
  shift,
}) => {
  await chooseLunch(page, origin);
  shift.run(
    "UPDATE dishes SET name='Market casado', available=0 WHERE id='chicken-casado'; DELETE FROM dishes WHERE id='iced-tea'",
  );
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByText(/Now named Market casado/)).toBeVisible();
  await expect(page.getByText(/Removed from the menu/)).toBeVisible();
  await expect(page.getByText(/Sold out/)).toBeVisible();
  await expect(page.getByLabel("Quantity for Market casado")).toHaveValue("2");
  await expect(page.getByLabel("Quantity for Iced tea")).toHaveValue("1");
  await expect(page.getByRole("button", { name: "Review order" })).toBeDisabled();
  await page.getByRole("button", { name: "Remove Iced tea" }).click();
  await expect(page.getByLabel("Quantity for Iced tea")).toHaveCount(0);
  shift.setAvailable("chicken-casado", true);
  await page.reload();
  await page.getByRole("button", { name: "Review order" }).click();
  await placeAndCapture(page);
  expect(shift.snapshot().orders).toHaveLength(1);
});

test.use({ timezoneId: "Asia/Tokyo" });
test("a browser in another time zone cannot place a review crossing the local closing boundary", async ({
  page,
  origin,
  shift,
}) => {
  shift.setClock(lateTime);
  await chooseLunch(page, origin);
  shift.setClock(closedTime);
  await page.getByRole("button", { name: "Place order" }).click();
  const correction = page.getByRole("region", { name: "Order not placed" });
  await expect(correction.getByText(/Ordering had closed/)).toBeVisible();
  await expect(
    correction.getByText(
      "Your quantities are saved. You can review your order when ordering reopens.",
    ),
  ).toBeVisible();
  await expect(page.getByText(/Saturday, December 5, 2026 at 10:00 AM/)).toBeVisible();
  await expect(page.getByLabel("Quantity for Chicken casado")).toHaveValue("2");
  const review = page.getByRole("button", { name: "Review order" });
  await expect(review).toBeDisabled();
  expect(shift.snapshot().orders).toHaveLength(0);

  shift.setClock("2026-12-05T16:00:00.000Z");
  await page.reload();
  await expect(correction.getByText(/Review the current total/)).toBeVisible();
  await expect(review).toBeEnabled();
});

async function tabTo(page: Page, control: Locator) {
  for (let step = 0; step < 20; step++) {
    await page.keyboard.press("Tab");
    if (await control.evaluate((element) => element === document.activeElement)) {
      expect(await control.evaluate((element) => getComputedStyle(element).outlineStyle)).toBe(
        "solid",
      );
      return;
    }
  }
  await expect(control).toBeFocused();
}

test("keyboard ordering at 320 px keeps the final dish and cart dock visible", async ({
  page,
  context,
  origin,
  shift,
}) => {
  await page.setViewportSize({ width: 320, height: 690 });
  await page.goto(origin);
  await expect(page.getByRole("link", { name: "Cart 0 items" })).toBeVisible();
  const dock = page.getByRole("link", { name: /^View cart / });
  for (const [dish, count] of [
    ["Chicken casado", 1],
    ["Vegetarian casado", 2],
    ["Iced tea", 3],
  ] as const) {
    const add = page.getByRole("button", { name: `Add ${dish}`, exact: true });
    await tabTo(page, add);
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("link", { name: `Cart ${count} item${count === 1 ? "" : "s"}`, exact: true }),
    ).toBeAttached();
    await expect(add).toBeFocused();
    if (count === 3) {
      await expect(dock).toBeInViewport({ ratio: 1 });
      await expect(add).toBeInViewport({ ratio: 1 });
      const lastDish = page
        .getByRole("listitem")
        .filter({ has: page.getByRole("heading", { name: dish }) });
      await expect(lastDish.getByRole("status")).toHaveText("Iced tea added to cart.");
      const rowBounds = await lastDish.boundingBox();
      const linkBounds = await dock.boundingBox();
      expect((rowBounds?.y ?? 0) + (rowBounds?.height ?? 0)).toBeLessThanOrEqual(
        linkBounds?.y ?? 0,
      );
    }
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await tabTo(page, dock);
  await page.keyboard.press("Enter");
  const tea = page.getByRole("textbox", { name: "Quantity for Iced tea" });
  await tea.waitFor();
  await tabTo(page, tea);
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("2");
  await expect(tea).toHaveValue("2");
  await expect(page.getByRole("link", { name: "Cart 4 items" })).toBeAttached();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const review = page.getByRole("button", { name: "Review order" });
  await tabTo(page, review);
  await page.keyboard.press("Enter");
  const payment = page.getByRole("region", { name: "Payment and placement" });
  await expect(payment.getByText("₡10,500", { exact: true })).toBeVisible();
  await expect(payment.getByText("Due at pickup", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  expect(shift.snapshot().orders).toHaveLength(0);
  const place = payment.getByRole("button", { name: "Place order", exact: true });
  const hold = deferred();
  await page.route("**/api/checkout", async (route) => {
    await hold.until;
    await route.continue();
  });
  await tabTo(page, place);
  await page.keyboard.press("Enter");
  await expect(payment.getByRole("status")).toHaveText("Placing your order…");
  await expect(place).toBeFocused();
  await expect(place).toBeDisabled();
  const other = await context.newPage();
  try {
    await other.goto(origin);
    await expect(
      other
        .getByRole("navigation", { name: "Ordering" })
        .getByRole("link", { name: "Pending order" }),
    ).toBeVisible();
    await expect(other.getByRole("button", { name: "Add Chicken casado" })).toBeDisabled();
    await other.goto(`${origin}/cart`);
    await expect(other.getByRole("heading", { name: "Pending order" })).toBeVisible();
    await expect(other.getByRole("textbox")).toHaveCount(0);
  } finally {
    hold.release();
  }
  await expect(page.getByRole("heading", { name: "Order 001" })).toBeFocused();
  await expect(other.getByRole("link", { name: "Cart 0 items" })).toBeVisible();
  expect(shift.snapshot().orders.map((order) => order.total_crc)).toEqual([10500]);
});
