import AxeBuilder from "@axe-core/playwright";

import { test, expect, chooseLunch } from "../support/browser-shift.ts";
import { closedTime } from "../support/shift.ts";

test("supplied menu and exact cart arithmetic with accessible errors", async ({
  page,
  origin,
  shift,
}) => {
  await page.goto(origin);
  const groups = page.locator(".menu-group");
  expect(await groups.locator("h2").allTextContents()).toEqual(["Meals", "Sides", "Drinks"]);
  const expected = shift.inspect((db) =>
    db
      .prepare(
        "SELECT d.name,d.description,d.unit_crc,d.available FROM dishes d JOIN categories c ON c.id=d.category_id ORDER BY c.position,d.position",
      )
      .all(),
  );
  expect(await groups.locator("h3").allTextContents()).toEqual(expected.map((d) => d.name));
  for (const item of expected) {
    const dish = groups
      .getByRole("listitem")
      .filter({ has: page.getByRole("heading", { name: String(item.name), exact: true }) });
    await expect(dish.getByText(String(item.description), { exact: true })).toBeVisible();
    await expect(
      dish.getByText(`₡${Number(item.unit_crc).toLocaleString("en-US")}`, { exact: true }),
    ).toBeVisible();
    const add = dish.getByRole("button", { name: `Add ${item.name}` });
    if (item.available) {
      await expect(add).toBeEnabled();
    } else {
      await expect(dish.getByText("Unavailable", { exact: true })).toBeVisible();
      await expect(add).toHaveCount(0);
    }
  }
  await expect(page.getByText("Daily (Costa Rica) · 10:00 AM–9:00 PM")).toBeVisible();
  await expect(page.getByText(/Pickup only. Pay at collection/)).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations.map((item) => item.id)).toEqual([]);

  for (const dish of ["Chicken casado", "Cheese empanada", "Iced tea", "Iced tea"]) {
    await page.getByRole("button", { name: `Add ${dish}` }).click();
  }
  await page
    .getByRole("navigation", { name: "Ordering" })
    .getByRole("link", { name: /^Cart [\d,]+ items?$/ })
    .click();
  const total = page.locator(".total");
  await expect(total).toContainText("₡7,900");
  const tea = page.getByLabel("Quantity for Iced tea");
  await tea.fill("3");
  await expect(total).toContainText("₡8,900");
  await tea.fill("2");
  const removeEmpanada = page.getByRole("button", { name: "Remove Cheese empanada" });
  await removeEmpanada.focus();
  await page.keyboard.press("Enter");
  await expect(total).toContainText("₡6,500");
  for (const raw of ["0", "-1", "1.5", "tea"]) {
    await tea.fill(raw);
    await expect(tea).toBeFocused();
    await expect(page.getByText(/Last valid quantity: 2/)).toBeVisible();
    await expect(tea).toHaveAccessibleDescription(/Last valid quantity: 2/);
    await expect(page.getByRole("button", { name: "Review order" })).toBeDisabled();
    await expect(total).toContainText("₡6,500");
  }
  expect((await new AxeBuilder({ page }).analyze()).violations.map((item) => item.id)).toEqual([]);
  await tea.fill("2");
  await expect(page.getByRole("button", { name: "Review order" })).toBeEnabled();
  await page.getByRole("button", { name: "Remove Iced tea" }).click();
  await page.getByRole("button", { name: "Remove Chicken casado" }).click();
  await expect(page.getByText("Your cart is empty.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to the menu" })).toBeFocused();
  await page.getByRole("link", { name: "Back to the menu" }).click();
  await expect(page.getByRole("heading", { name: "Pickup ordering" })).toBeVisible();
});

test("same-profile reopen, closed edits, next opening, empty schedule and empty menu", async ({
  page,
  context,
  origin,
  shift,
}) => {
  await chooseLunch(page, origin);
  await page.close();
  const returning = await context.newPage();
  shift.setClock(closedTime);
  await returning.goto(origin + "/cart");
  await expect(returning.getByLabel("Quantity for Chicken casado")).toHaveValue("2");
  await expect(returning.getByLabel("Quantity for Iced tea")).toHaveValue("1");
  await expect(returning.locator(".total")).toContainText("₡10,000");
  await expect(returning.getByText(/Saturday, December 5, 2026 at 10:00 AM/)).toBeVisible();
  await returning.getByLabel("Quantity for Chicken casado").fill("1");
  await expect(returning.locator(".total")).toContainText("₡5,500");
  await expect(returning.getByRole("button", { name: "Review order" })).toBeDisabled();
  shift.run("DELETE FROM weekly_hours; DELETE FROM dishes");
  await returning.goto(origin);
  await expect(returning.getByText(/Ordering is unavailable right now/)).toBeVisible();
  await expect(returning.getByText(/Demo contact — not monitored/)).toBeVisible();
  await expect(returning.getByText(/Next opening/)).toHaveCount(0);
  shift.run(
    "INSERT INTO dishes VALUES ('test-side', 'sides', 1, 'Test side', 'Fixture side', 100, 1)",
  );
  await returning.reload();
  await returning.getByRole("button", { name: "Add Test side" }).click();
  await expect(returning.getByRole("link", { name: "Cart 3 items" })).toBeVisible();
});

test("narrow reflow, visible keyboard targets and reduced-motion colors", async ({
  page,
  origin,
}) => {
  await page.setViewportSize({ width: 320, height: 690 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(origin);
  await page.addStyleTag({ content: "html { font-size: 200%; }" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const button = page.getByRole("button", { name: "Add Chicken casado" });
  await button.waitFor();
  expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await page.keyboard.press("Tab");
  const focused = await page.evaluate(
    () => getComputedStyle(document.activeElement as Element).outlineStyle,
  );
  expect(focused).toBe("solid");
});

test("saved quantity follows the cart dock, another tab, reload and removal", async ({
  page,
  context,
  origin,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin);
  const header = page.getByRole("navigation", { name: "Ordering" });
  const headerCart = header.getByRole("link", { name: /^Cart / });
  await expect(headerCart).toHaveAccessibleName("Cart 0 items");
  await expect(headerCart).toHaveText("Cart 0 items");
  for (const dish of ["Chicken casado", "Vegetarian casado", "Iced tea"]) {
    const add = page.getByRole("button", { name: `Add ${dish}`, exact: true });
    await add.scrollIntoViewIfNeeded();
    await add.focus();
    const before = await page.evaluate(() => scrollY);
    await page.keyboard.press("Enter");
    const row = page
      .getByRole("listitem")
      .filter({ has: page.getByRole("heading", { name: dish }) });
    await expect(row.getByRole("status")).toHaveText(`${dish} added to cart.`);
    await expect(add).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(before);
  }
  const dock = page.getByRole("link", { name: /^View cart / });
  await expect(headerCart).toHaveAccessibleName("Cart 3 items");
  await expect(headerCart).not.toBeInViewport();
  await expect(dock).toBeInViewport({ ratio: 1 });

  const other = await context.newPage();
  await other.goto(`${origin}/cart`);
  const tea = other.getByRole("textbox", { name: "Quantity for Iced tea" });
  await tea.fill("3");
  await expect(tea).toHaveValue("3");
  await expect(headerCart).toHaveAccessibleName("Cart 5 items");
  await expect(dock).toHaveAccessibleName("View cart 5 items");
  const otherHeaderCart = other.getByRole("link", { name: /^Cart / });
  await expect(otherHeaderCart).toHaveAccessibleName("Cart 5 items");
  await tea.fill("0");
  await expect(tea).toHaveAccessibleDescription(/Last valid quantity: 3/);
  await expect(dock).toHaveAccessibleName("View cart 5 items");
  await tea.fill("3");

  await dock.click();
  await expect(page.getByRole("heading", { name: "Your cart" })).toBeVisible();
  await page.reload();
  await expect(headerCart).toHaveAccessibleName("Cart 5 items");
  await expect(page.getByRole("textbox", { name: "Quantity for Iced tea" })).toHaveValue("3");
  for (const dish of ["Chicken casado", "Vegetarian casado", "Iced tea"])
    await page.getByRole("button", { name: `Remove ${dish}` }).click();
  await expect(headerCart).toHaveAccessibleName("Cart 0 items");
  await expect(otherHeaderCart).toHaveAccessibleName("Cart 0 items");
  await expect(page.getByText("Your cart is empty.")).toBeVisible();
});

test("the server-rendered menu stays readable while the cart loads or storage is denied", async ({
  page,
  origin,
}) => {
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await page.goto(origin);
  await expect(page.getByRole("heading", { name: "Chicken casado" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Cart Loading…" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add Chicken casado" })).toBeDisabled();

  await page.unrouteAll();
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", {
      get() {
        throw new DOMException("Test storage unavailable", "SecurityError");
      },
    });
  });
  await page.reload();
  await expect(page.getByRole("link", { name: "Cart Unavailable" })).toBeVisible();
  await expect(page.getByText(/This browser could not open your saved cart/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Cart 0 items" })).toHaveCount(0);
  await page.getByRole("link", { name: "Cart Unavailable" }).click();
  await expect(page.getByText("Could not read your saved cart. Try reloading.")).toBeVisible();
});
