import AxeBuilder from "@axe-core/playwright";

import { test, expect, chooseLunch, deferred, watchCheckout } from "../support/browser-shift.ts";
import { closedTime, lateTime } from "../support/shift.ts";

for (const accepted of [true, false]) {
  for (const action of ["Check order", "Retry safely"]) {
    test(`lost ${accepted ? "acceptance" : "rejection"}, ${action} selected first after close`, async ({
      page,
      origin,
      shift,
    }) => {
      shift.setClock(lateTime);
      await chooseLunch(page, origin);
      if (!accepted) shift.setAvailable("chicken-casado", false);
      const seen = await watchCheckout(page);
      await page.route(
        "**/api/checkout",
        async (route) => {
          const committed = await route.fetch();
          expect(committed.status()).toBe(200);
          expect(shift.snapshot().checkout_decisions).toHaveLength(1);
          if (accepted) {
            const records = shift.snapshot();
            expect([
              records.orders.length,
              records.order_lines.length,
              records.order_events.length,
            ]).toEqual([1, 2, 1]);
            expect(records.orders[0].status).toBe("Received");
          } else expect(shift.snapshot().orders).toHaveLength(0);
          await route.abort("connectionreset");
        },
        { times: 1 },
      );
      await page.getByRole("button", { name: "Place order" }).click();
      await expect(page.getByRole("heading", { name: "Pending order" })).toBeVisible();
      await expect(page.getByRole("list", { name: "Meal" })).toContainText("Chicken casado");
      await expect(page.locator(".total")).toContainText("₡10,000");
      if (accepted && action === "Check order") {
        expect(
          (await new AxeBuilder({ page }).analyze()).violations.map((item) => item.id),
        ).toEqual([]);
      }
      shift.setClock(closedTime);
      shift.setAvailable("chicken-casado", true);
      shift.setPrice("chicken-casado", 4700);
      if (accepted) {
        const pickup = String(shift.snapshot().orders[0].pickup_number);
        shift.setStatus(pickup, "Preparing");
        shift.setStatus(pickup, "Ready");
      }
      const snapshot = shift.snapshot();
      await page.goto(origin + "/cart");
      const recovery = page.getByRole("region", { name: "Order recovery" });
      const check = recovery.getByRole("button", { name: "Check order" });
      const retry = recovery.getByRole("button", { name: "Retry safely" });
      await expect(check).toHaveAccessibleDescription(/read-only check/);
      await expect(retry).toHaveAccessibleDescription(/same saved attempt/);
      const chosen = action === "Check order" ? check : retry;
      const gate = deferred();
      await page.route(
        action === "Check order" ? "**/api/checkout/outcome" : "**/api/checkout",
        async (route) => {
          await gate.until;
          await route.continue();
        },
        { times: 1 },
      );
      try {
        await chosen.focus();
        await page.keyboard.press("Enter");
        await expect(recovery.getByRole("status")).toContainText(
          action === "Check order" ? /Checking for the restaurant/ : /Retrying your saved order/,
        );
        await expect(check).toBeDisabled();
        await expect(retry).toBeDisabled();
        await expect(chosen).toBeFocused();
      } finally {
        gate.release();
      }
      if (accepted) {
        await expect(page.getByRole("heading", { name: /^Order \d+$/ })).toBeVisible();
        await expect(page.getByText(/^Ready$/)).toBeVisible();
        await expect(page.getByText("2 × ₡4,500")).toBeVisible();
        await expect(page.locator(".total")).toContainText("₡10,000");
      } else {
        await expect(page.getByText(/Sold out/)).toBeVisible();
        await expect(page.getByText(/Closed for new orders/)).toBeVisible();
        await expect(page.getByLabel("Quantity for Chicken casado")).toHaveValue("2");
      }
      expect(shift.snapshot()).toEqual(snapshot);
      expect(seen.posts).toBe(action === "Retry safely" ? 2 : 1);
    });
  }
}

for (const variant of ["open", "changed", "closed", "reattached"]) {
  test(`undelivered and unresolved · ${variant}`, async ({ page, origin, shift }) => {
    await chooseLunch(page, origin);
    const seen = await watchCheckout(page);
    await page.route("**/api/checkout", (route) => route.abort("connectionreset"), { times: 1 });
    await page.getByRole("button", { name: "Place order" }).click();
    await expect(page.getByRole("heading", { name: "Pending order" })).toBeVisible();
    await page.getByRole("button", { name: "Check order" }).click();
    await expect(page.getByRole("status").filter({ hasText: /Wait, check again/ })).toBeVisible();
    expect(shift.snapshot().checkout_decisions).toHaveLength(0);
    if (variant === "changed") shift.setPrice("chicken-casado", 4600);
    if (variant === "closed") {
      shift.setClock(closedTime);
      await page.getByRole("button", { name: "Check order" }).click();
      await expect(page.getByRole("status").filter({ hasText: /Wait, check again/ })).toBeVisible();
      expect(shift.snapshot().checkout_decisions).toHaveLength(0);
    }
    if (variant === "reattached") {
      shift.detach();
      for (const action of ["Check order", "Retry safely"]) {
        await page.getByRole("button", { name: action }).click();
        await expect(
          page.getByRole("status").filter({ hasText: /Wait, check again/ }),
        ).toBeVisible();
        await expect(page.getByRole("button", { name: "Retry safely" })).toBeVisible();
      }
      shift.reattach();
      expect(shift.snapshot().checkout_decisions).toHaveLength(0);
    }
    await page.getByRole("button", { name: "Retry safely" }).click();
    if (["open", "reattached"].includes(variant)) {
      await expect(page.getByText("Order total", { exact: true })).toBeVisible();
      expect(shift.snapshot().orders).toHaveLength(1);
    } else {
      await expect(page.getByRole("heading", { name: "Order not placed" })).toBeVisible();
      expect(shift.snapshot().orders).toHaveLength(0);
    }
    expect(shift.snapshot().checkout_decisions).toHaveLength(1);
    expect(seen.posts).toBe(variant === "reattached" ? 3 : 2);
  });
}

test("a second lost response keeps both actions, then simultaneous same-attempt retries return a single ticket", async ({
  page,
  context,
  origin,
  shift,
}) => {
  await chooseLunch(page, origin);
  await page.route(
    "**/api/checkout",
    async (route) => {
      await route.fetch();
      await route.abort("connectionreset");
    },
    { times: 2 },
  );
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByRole("heading", { name: "Pending order" })).toBeVisible();
  await page.getByRole("button", { name: "Retry safely" }).click();
  await expect(page.getByRole("status").filter({ hasText: /Wait, check again/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Check order" })).toBeVisible();
  const other = await context.newPage();
  await other.goto(origin + "/cart");
  const seen = await watchCheckout(other);
  const primary = await watchCheckout(page);
  const gate = deferred();
  await context.route("**/api/checkout", async (route) => {
    await gate.until;
    await route.continue();
  });

  await Promise.all([
    page.getByRole("button", { name: "Retry safely" }).click(),
    other.getByRole("button", { name: "Retry safely" }).click(),
  ]);
  await expect.poll(() => seen.posts + primary.posts).toBe(2);
  gate.release();
  await expect(page.getByText("Order total", { exact: true })).toBeVisible();
  await expect(other.getByText("Order total", { exact: true })).toBeVisible();
  expect(seen.posts + primary.posts).toBe(2);
  expect(Object.values(shift.snapshot()).map((rows) => rows.length)).toEqual([1, 2, 1, 1]);
});

test("a recorded rejection with a failed local save only offers Check order", async ({
  page,
  origin,
  shift,
}) => {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      if (value.rejection && sessionStorage.getItem("mesa-fail-rejection-save"))
        throw new DOMException("Controlled failure", "QuotaExceededError");
      return put.call(this, value, key);
    };
  });
  await chooseLunch(page, origin);
  shift.setAvailable("chicken-casado", false);
  const seen = await watchCheckout(page);
  await page.route(
    "**/api/checkout",
    async (route) => {
      await route.fetch();
      await route.abort("connectionreset");
    },
    { times: 1 },
  );
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByRole("heading", { name: "Pending order" })).toBeVisible();
  await page.evaluate(() => sessionStorage.setItem("mesa-fail-rejection-save", "1"));
  const recovery = page.getByRole("region", { name: "Order recovery" });
  const check = recovery.getByRole("button", { name: "Check order" });
  await check.click();
  await expect(page.getByRole("heading", { name: "Order decision recorded" })).toBeVisible();
  await expect(recovery.getByRole("button")).toHaveCount(1);
  await expect(check).toHaveAccessibleDescription(/saves the recorded decision/);
  const correction = page.getByRole("region", { name: "Order not placed" });
  await expect(correction).toContainText("Sold out");
  await expect(
    correction.getByText(/review the current total|remove unavailable dishes/i),
  ).toHaveCount(0);
  await expect(correction.getByRole("link", { name: "Chicken casado" })).toHaveCount(0);
  await page.evaluate(() => sessionStorage.removeItem("mesa-fail-rejection-save"));
  await check.click();
  await expect(page.getByRole("heading", { name: "Your cart" })).toBeVisible();
  await expect(page.getByLabel("Quantity for Chicken casado")).toBeEditable();
  expect(seen.posts).toBe(1);
  expect(shift.snapshot().orders).toHaveLength(0);
});
