import {
  test,
  expect,
  chooseLunch,
  deferred,
  placeAndCapture,
  watchCheckout,
} from "../support/browser-shift.ts";

for (const ready of [false, true]) {
  test(`offline reopen after ${ready ? "an already-controlled visit" : "a short first visit"}`, async ({
    page,
    context,
    origin,
    shift,
  }) => {
    if (ready) {
      await page.goto(origin);
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
      await expect
        .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
        .toBe(true);
    }
    await chooseLunch(page, origin);
    await page.route(
      "**/api/checkout",
      async (route) => {
        await route.fetch();
        await route.abort();
      },
      { times: 1 },
    );
    await page.getByRole("button", { name: "Place order" }).click();
    await expect(page.getByRole("heading", { name: "Pending order" })).toBeVisible();
    expect(shift.snapshot().orders).toHaveLength(1);
    await page.close();
    await context.setOffline(true);
    const returning = await context.newPage();
    const seen = await watchCheckout(returning);
    await returning.goto(origin + "/cart");
    await expect(returning.getByRole("heading", { name: "Pending order" })).toBeVisible();
    await expect(returning.getByText("2 × ₡4,500")).toBeVisible();
    await expect(returning.getByText("1 × ₡1,000")).toBeVisible();
    await expect(returning.locator(".total")).toContainText("₡10,000");
    await returning.reload();
    expect(seen.posts).toBe(0);
    await returning.getByRole("button", { name: "Check order" }).click();
    await expect(
      returning.getByRole("status").filter({ hasText: /Wait, check again/ }),
    ).toBeVisible();
    await returning.getByRole("button", { name: "Retry safely" }).click();
    await expect(
      returning.getByRole("status").filter({ hasText: /Wait, check again/ }),
    ).toBeVisible();
    expect(seen.posts).toBe(1);
    await context.setOffline(false);
    await expect(returning.getByText("Order total", { exact: true })).toBeVisible();
    expect(seen.posts).toBe(1);
    expect(shift.snapshot().orders).toHaveLength(1);
    const entries = await returning.evaluate(async () => {
      const keys = await caches.keys();
      return (
        await Promise.all(
          keys.map(async (key) =>
            (await (await caches.open(key)).keys()).map((req) => new URL(req.url).pathname),
          ),
        )
      ).flat();
    });
    expect(entries).toHaveLength(3);
    expect(entries.every((entry) => entry.startsWith("/ordering-assets/"))).toBe(true);
  });
}

test("simultaneous placements save one identity, stale reviews send nothing, fresh intent gets a separate ticket", async ({
  page,
  context,
  origin,
  shift,
}) => {
  await chooseLunch(page, origin);
  const other = await context.newPage();
  await other.goto(origin + "/checkout");
  await expect(other.getByText("Due at pickup")).toBeVisible();
  const first = await watchCheckout(page);
  const second = await watchCheckout(other);
  const gate = deferred();
  const held = async (route: import("@playwright/test").Route) => {
    await gate.until;
    await route.abort();
  };
  await page.route("**/api/checkout", held, { times: 1 });
  await other.route("**/api/checkout", held, { times: 1 });
  await Promise.all([
    page.getByRole("button", { name: "Place order" }).click({ force: true }),
    other.getByRole("button", { name: "Place order" }).click({ force: true }),
  ]);
  await expect.poll(() => first.posts + second.posts).toBe(1);
  gate.release();
  await expect(page.getByRole("heading", { name: "Pending order" })).toBeVisible();
  await expect(other.getByRole("heading", { name: "Pending order" })).toBeVisible();
  await page.unroute("**/api/checkout", held);
  await other.unroute("**/api/checkout", held);
  await page.getByRole("button", { name: "Retry safely" }).click();
  await expect(page.getByText("Order total", { exact: true })).toBeVisible();
  const oldUrl = page.url();
  const oldLink = await page.getByRole("link", { name: "View progress" }).getAttribute("href");
  expect(shift.snapshot().orders).toHaveLength(1);

  await chooseLunch(page, origin);
  await other.goto(origin + "/cart");
  await other.getByLabel("Quantity for Chicken casado").fill("3");
  await expect(other.locator(".total")).toContainText("₡14,500");
  const count = first.posts;
  await expect(page.getByText(/Your cart changed. Return/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Place order" })).toBeDisabled();
  expect(first.posts).toBe(count);
  await other.getByLabel("Quantity for Chicken casado").fill("2");
  await expect(other.locator(".total")).toContainText("₡10,000");
  await page.getByRole("link", { name: "Back to the cart" }).click();
  await page.getByRole("button", { name: "Review order" }).click();
  const fresh = await placeAndCapture(page);
  expect(fresh.trackingUrl === oldLink).toBe(false);
  expect(shift.snapshot().orders).toHaveLength(2);
  await page.goto(oldUrl);
  await expect(page.getByText("Order total", { exact: true })).toBeVisible();
  expect(
    (await page.getByRole("link", { name: "View progress" }).getAttribute("href")) === oldLink,
  ).toBe(true);
});

test("identical baskets in independent profiles recover only their respective outcome", async ({
  page,
  browser,
  origin,
  shift,
}) => {
  const otherContext = await browser.newContext();
  try {
    const other = await otherContext.newPage();
    await chooseLunch(page, origin);
    await chooseLunch(other, origin);
    await page.route(
      "**/api/checkout",
      async (route) => {
        await route.fetch();
        await route.abort();
      },
      { times: 1 },
    );
    await page.getByRole("button", { name: "Place order" }).click();
    await expect(page.getByRole("heading", { name: "Pending order" })).toBeVisible();
    shift.setAvailable("chicken-casado", false);
    await other.route(
      "**/api/checkout",
      async (route) => {
        await route.fetch();
        await route.abort();
      },
      { times: 1 },
    );
    await other.getByRole("button", { name: "Place order" }).click();
    await expect(other.getByRole("heading", { name: "Pending order" })).toBeVisible();
    await page.getByRole("button", { name: "Check order" }).click();
    await other.getByRole("button", { name: "Check order" }).click();
    await expect(page.getByText("Order total", { exact: true })).toBeVisible();
    await expect(other.getByText(/Sold out/)).toBeVisible();
    expect(shift.snapshot().orders).toHaveLength(1);
    expect(shift.snapshot().checkout_decisions).toHaveLength(2);
  } finally {
    await otherContext.close();
  }
});
