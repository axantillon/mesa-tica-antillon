import type { Page } from "@playwright/test";

import type { TrackingSnapshot } from "../../src/tracking/read-snapshot.ts";
import { expect } from "./browser-shift.ts";
import type { TrackingFixture } from "./shift.ts";

export const progressRegion = (page: Page) => page.getByRole("region", { name: "Order progress" });
export const announcement = (page: Page) => progressRegion(page).getByRole("status");
export const lastCheck = (page: Page) => progressRegion(page).locator("time");
export const failure = { error: "unavailable" };
export const invalid = { error: "invalid-link" };

export function originalUrl(origin: string, order: TrackingFixture) {
  return origin + "/track#" + order.token;
}

export async function openFixture(page: Page, origin: string, order: TrackingFixture) {
  try {
    await page.goto(originalUrl(origin, order));
  } catch {
    throw new Error("The disposable private link did not open");
  }
}

export async function snapshot(page: Page, origin: string, order: TrackingFixture) {
  const response = await page.request.get(origin + "/api/tracking", {
    headers: { Authorization: "Bearer " + order.token },
  });
  expect(response.status()).toBe(200);
  return (await response.json()) as TrackingSnapshot;
}

type Delivered = { status: number; body: unknown };
type Pending = {
  signal: AbortSignal | null | undefined;
  bearer: string | null;
  send: (reply: Delivered) => void;
  sendBody?: () => void;
};
type Controls = { pending: Pending[]; observations: string[]; hidden: boolean };

declare global {
  interface Window {
    trackingTest: Controls;
  }
}

export async function installTransport(page: Page) {
  await page.clock.install();
  await page.addInitScript(() => {
    const controls = { pending: [] as Pending[], observations: [] as string[], hidden: false };
    window.trackingTest = controls;
    Object.defineProperty(document, "visibilityState", {
      get: () => (controls.hidden ? "hidden" : "visible"),
    });
    const base = window.fetch.bind(window);
    window.fetch = (input, init) => {
      if (input !== "/api/tracking") return base(input, init);
      return new Promise<Response>((resolve) => {
        const entry: Pending = {
          signal: init?.signal,
          bearer: new Headers(init?.headers).get("authorization"),
          send: ({ status, body }) => {
            // Deliver headers now and permit the body to arrive after the attempt is retired.
            const response = new Response(null, { status });
            response.json = () =>
              new Promise((done) => {
                entry.sendBody = () => done(body);
              });
            resolve(response);
          },
        };
        controls.pending.push(entry);
      });
    };
    const watch = () => {
      const main = document.querySelector("main");
      if (!main) throw new Error("Tracking landmarks missing");
      const record = () => controls.observations.push(main.innerText);
      new MutationObserver(record).observe(main, {
        subtree: true,
        childList: true,
        characterData: true,
      });
    };
    document.addEventListener("DOMContentLoaded", watch, { once: true });
  });
}

export async function waitForReads(page: Page, count: number) {
  await expect.poll(() => page.evaluate(() => window.trackingTest.pending.length)).toBe(count);
}

export async function belongsTo(page: Page, index: number, fixture: TrackingFixture) {
  expect(
    await page.evaluate(
      (input) => window.trackingTest.pending[input.index]?.bearer === "Bearer " + input.token,
      { index, token: fixture.token },
    ),
  ).toBe(true);
}

export async function headers(page: Page, index: number, body: unknown, status = 200) {
  await page.evaluate((input) => window.trackingTest.pending[input.position].send(input.reply), {
    position: index,
    reply: { status, body },
  });
  await expect
    .poll(() =>
      page.evaluate((position) => Boolean(window.trackingTest.pending[position].sendBody), index),
    )
    .toBe(true);
}

export async function releaseBody(page: Page, index: number) {
  await page.evaluate((position) => window.trackingTest.pending[position].sendBody?.(), index);
}

export async function deliver(page: Page, index: number, result: unknown, status = 200) {
  if (status === 200 || status === 401) {
    await headers(page, index, result, status);
    await releaseBody(page, index);
  } else {
    await page.evaluate((input) => window.trackingTest.pending[input.position].send(input.reply), {
      position: index,
      reply: { status, body: null },
    });
  }
}

export async function visibility(page: Page, hidden: boolean) {
  await page.evaluate((value) => {
    window.trackingTest.hidden = value;
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
}

export async function reconnect(page: Page) {
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
}

export async function switchLink(page: Page, fixture: TrackingFixture) {
  await page.evaluate((token) => {
    location.hash = token;
  }, fixture.token);
}

export const stale = (page: Page) =>
  progressRegion(page)
    .locator(".status-word")
    .filter({ hasText: /Last known status/ });
