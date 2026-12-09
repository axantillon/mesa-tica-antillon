import { test as base, expect } from "@playwright/test";
import type { Page, Route } from "@playwright/test";

import type { Accepted, GuestSummary, Status } from "../../src/ordering/types.ts";
import { makeShift, startShift } from "./shift.ts";
import type { Shift } from "./shift.ts";

export const test = base.extend<{
  shift: Shift;
  origin: string;
  server: Awaited<ReturnType<typeof startShift>>;
}>({
  shift: async ({}, provide) => {
    const shift = makeShift();
    try {
      await provide(shift);
    } finally {
      shift.dispose();
    }
  },
  server: async ({ shift }, provide) => {
    const server = await startShift(shift);
    try {
      await provide(server);
    } finally {
      await server.stop();
    }
  },
  origin: async ({ server }, provide) => provide(server.origin),
});
export { expect };

export async function chooseLunch(page: Page, origin: string, quantities = { chicken: 2, tea: 1 }) {
  await page.goto(origin);
  for (let i = 0; i < quantities.chicken; i++)
    await page.getByRole("button", { name: "Add Chicken casado" }).click();
  for (let i = 0; i < quantities.tea; i++)
    await page.getByRole("button", { name: "Add Iced tea" }).click();
  await page
    .getByRole("navigation", { name: "Ordering" })
    .getByRole("link", { name: /^Cart [\d,]+ items?$/ })
    .click();
  for (const [name, quantity] of [
    ["Chicken casado", quantities.chicken],
    ["Iced tea", quantities.tea],
  ] as const) {
    if (quantity)
      await expect(page.getByLabel(`Quantity for ${name}`)).toHaveValue(String(quantity));
  }
  await page.getByRole("button", { name: "Review order" }).click();
  await expect(page.getByText("Due at pickup", { exact: true })).toBeVisible();
}

export async function watchCheckout(page: Page) {
  const seen = { posts: 0, checks: 0 };
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path === "/api/checkout" && request.method() === "POST") seen.posts++;
    if (path === "/api/checkout/outcome" && request.method() === "GET") seen.checks++;
  });
  return seen;
}

export function deferred() {
  let release!: () => void;
  const until = new Promise<void>((yes) => {
    release = yes;
  });
  return { until, release };
}

export async function placeAndCapture(page: Page, hold?: Promise<void>): Promise<Accepted> {
  let publish!: (result: Accepted) => void;
  let fail!: (error: unknown) => void;
  const captured = new Promise<Accepted>((resolve, reject) => {
    publish = resolve;
    fail = reject;
  });
  await page.route(
    "**/api/checkout",
    async (route) => {
      try {
        await hold;
        const response = await route.fetch();
        const result = (await response.json()) as Accepted;
        publish(result);
        await route.fulfill({ response });
      } catch (error) {
        fail(error);
      }
    },
    { times: 1 },
  );
  await page.getByRole("button", { name: "Place order" }).click();
  const result = await captured;
  expect(result.outcome).toBe("accepted");
  await expect(
    page.getByRole("heading", { name: `Order ${result.summary.pickupNumber}` }),
  ).toBeVisible();
  return result;
}

export function progressReply(accepted: Accepted, status: Status, minute: number): GuestSummary {
  const number = accepted.summary.pickupNumber;
  const guidance = {
    Received: "Wait for Ready. You’ll pay at collection.",
    Preparing: "The kitchen is preparing your order. Wait for Ready. You’ll pay at collection.",
    Ready: `Collect at the Mesa Tica pickup counter. Show order number ${number} and pay at collection.`,
    Collected: "Your order was collected.",
    Cancelled: "The restaurant cancelled your order.",
  };
  return {
    ...accepted.summary,
    status,
    guidance: guidance[status],
    checkedAt: `2026-12-04T18:${String(minute).padStart(2, "0")}:00.000Z`,
    ...(status === "Cancelled" && {
      cancellationReason: "A power interruption affected the kitchen.",
      demoContact: {
        label: "Demo contact — not monitored",
        address: "demo-contact@example.invalid",
      },
    }),
  };
}

export async function reply(route: Route, json: unknown, status = 200) {
  await route.fulfill({ status, json, headers: { "Cache-Control": "private, no-store" } });
}
