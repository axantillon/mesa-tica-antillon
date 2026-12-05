import AxeBuilder from "@axe-core/playwright";

import { test, expect, chooseLunch, deferred, placeAndCapture } from "../support/browser-shift.ts";
import { closedTime, lateTime, openingTime } from "../support/shift.ts";

test("review writes nothing and accepted receipt matches every reviewed line by pickup number", async ({
  page,
  origin,
  shift,
}) => {
  shift.setClock(openingTime);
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
  const release = deferred();
  const place = placeAndCapture(page, release.until);
  await expect(page.getByText("Placing your order…", { exact: true })).toBeVisible();
  release.release();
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
  await page.getByRole("link", { name: "Cart", exact: true }).click();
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
      await expect(page.getByText("Subtotal · ₡9,200")).toBeVisible();
    }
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
  await expect(page.getByText(/Ordering had closed/)).toBeVisible();
  await expect(page.getByText(/Saturday, December 5, 2026 at 10:00 AM/)).toBeVisible();
  await expect(page.getByLabel("Quantity for Chicken casado")).toHaveValue("2");
  expect(shift.snapshot().orders).toHaveLength(0);
});
