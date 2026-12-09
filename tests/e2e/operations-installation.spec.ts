import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";

import type { Page } from "@playwright/test";

import { readVerified } from "../../src/db/open.ts";
import { localTime } from "../../src/staff/format.ts";
import { expect, test } from "../support/browser-shift.ts";
import { changeAvailability, operatorCommand, record } from "../support/operations.ts";
import { makeShift, startShift } from "../support/shift.ts";
import {
  changeButton,
  detailUrl,
  kitchen,
  orderMeal,
  signIn,
  statusLabel,
} from "../support/staff-browser.ts";
import { openOriginal, verifyGuest } from "../support/staff-tracking.ts";

async function verifyMenu(page: Page, origin: string) {
  await page.goto(origin);
  await expect(page.getByText("Mesa Tica", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Mesa Tica pickup counter · Fictional demo location", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Pickup only. Pay at collection. Keep your tracking link private.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByText("Demo contact — not monitored · demo-contact@example.invalid", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Daily (Costa Rica) · 10:00 AM–9:00 PM")).toBeVisible();
  await expect(page.locator(".menu-group h2")).toHaveText(["Meals", "Sides", "Drinks"]);
  const rows = [
    ["Chicken casado", "Rice, beans, chicken, salad and plantain.", "₡4,500", true],
    ["Vegetarian casado", "Rice, beans, vegetables, salad and plantain.", "₡4,000", true],
    ["Fish casado", "Rice, beans, fish and salad.", "₡5,000", false],
    ["Beef empanada", "Corn pastry filled with seasoned beef.", "₡1,500", true],
    ["Cheese empanada", "Corn pastry filled with cheese.", "₡1,400", true],
    ["Garden salad", "Lettuce, tomato and cucumber.", "₡2,500", true],
    ["Plantain side", "Sweet fried plantain.", "₡1,200", true],
    ["Horchata", "Rice drink, 350 mL.", "₡1,300", true],
    ["Iced tea", "Unsweetened tea, 350 mL.", "₡1,000", true],
  ] as const;
  await expect(page.locator(".catalog h3")).toHaveText(rows.map(([name]) => name));
  for (const [name, description, price, available] of rows) {
    const row = page
      .locator(".catalog li")
      .filter({ has: page.getByRole("heading", { name, exact: true }) });
    for (const value of [description, price]) {
      await expect(row.getByText(value, { exact: true })).toBeVisible();
    }
    const add = row.getByRole("button", { name: `Add ${name}`, exact: true });
    if (available) {
      await expect(add).toBeEnabled();
    } else {
      await expect(row.getByText("Unavailable", { exact: true })).toBeVisible();
      await expect(add).toHaveCount(0);
    }
  }
}

async function signOut(page: Page, origin: string) {
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Staff sign-in" })).toBeVisible();
  expect((await page.request.get(origin + "/api/staff/orders?filter=All")).status()).toBe(401);
}

test("README setup retains both accounts and a healthy empty queue across restart, then preserves the populated alternate installation", async ({
  page,
  browser,
}) => {
  test.setTimeout(75_000);
  const shift = makeShift();
  const directory = join(shift.root, ".local", "alternate");
  const alternatePath = join(directory, "mesa.sqlite");
  const initialPath = join(shift.root, ".local", "mesa.sqlite");
  const credentials = join(shift.root, ".local", "staff-accounts.txt");
  const alternate = {
    ...shift,
    path: alternatePath,
    config: {
      ...shift.config,
      dbPath: alternatePath,
      host: "localhost",
      port: 3101,
      origin: "http://localhost:3101",
    },
  };
  const base = { ...shift, path: initialPath };
  const env = { ...process.env };
  for (const key of [
    "MESA_LUIS_PASSWORD",
    "MESA_ELENA_PASSWORD",
    "MESA_HOST",
    "PORT",
    "MESA_PUBLIC_ORIGIN",
    "MESA_DB_PATH",
  ])
    delete env[key];
  const init = (settings: Record<string, string>) =>
    spawnSync(process.execPath, [join(process.cwd(), "src/operations/init.ts"), "--new"], {
      cwd: shift.root,
      env: { ...env, ...settings },
      encoding: "utf8",
    });
  const luis = await browser.newContext();
  const elena = await browser.newContext();
  const guest = await browser.newContext();
  let service: Awaited<ReturnType<typeof startShift>> | undefined;
  try {
    const initial = init({});
    expect(initial.status).toBe(0);
    expect(initial.stdout.includes(realpathSync(initialPath))).toBe(true);
    const file = readFileSync(credentials);
    mkdirSync(directory, { mode: 0o700 });
    const custom = init({
      MESA_HOST: "localhost",
      PORT: "3101",
      MESA_PUBLIC_ORIGIN: "http://localhost:3101",
      MESA_DB_PATH: alternatePath,
    });
    expect(custom.status).toBe(0);
    expect(readdirSync(directory)).toEqual(["mesa.sqlite"]);
    expect(readFileSync(credentials).equals(file)).toBe(true);
    expect(spawnSync("git", ["check-ignore", ".local/staff-accounts.txt"]).status).toBe(0);
    service = await startShift(base, 0, { launcher: true });
    const { origin, port } = service;
    const prep = await luis.newPage();
    const counter = await elena.newPage();
    for (const minute of [0, 1]) {
      shift.setClock(`2026-12-04T18:0${minute}:00.000Z`);
      if (minute) {
        await service.stop();
        service = await startShift(base, port, { launcher: true });
      }
      await verifyMenu(page, origin);
      for (const [employee, tab] of [
        ["luis", prep],
        ["elena", counter],
      ] as const) {
        await signIn(tab, origin, shift, employee);
        await tab.getByLabel("Queue filter").selectOption("All");
        await expect(tab.getByText("No orders in All.")).toBeVisible();
        await expect(tab.locator(".staff-check time")).toHaveAttribute(
          "datetime",
          `2026-12-04T18:0${minute}:00.000Z`,
        );
        await signOut(tab, origin);
      }
    }
    record("empty after restart", {
      filter: "All",
      rows: 0,
      checked: localTime("2026-12-04T18:01:00.000Z"),
      accounts: 2,
    });

    await service.stop();
    service = await startShift(alternate, 3101, { host: "localhost", launcher: true });
    const customOrigin = service.origin;
    const diagnostic = operatorCommand(alternate, "db:status");
    expect(diagnostic.status).toBe(0);
    expect(diagnostic.stdout.includes(realpathSync(alternatePath))).toBe(true);
    expect(diagnostic.stdout).toContain("Schema 1 compatible");
    const accepted = await orderMeal(page, customOrigin, { chicken: 1, tea: 0 });
    expect(new URL(accepted.trackingUrl).origin).toBe(customOrigin);
    const receiptPath = page.url();
    await signIn(prep, customOrigin, shift, "luis");
    const cookie = (await luis.cookies(customOrigin)).find(({ httpOnly }) => httpOnly);
    expect(cookie?.secure).toBe(false);
    expect(cookie?.sameSite).toBe("Strict");
    const before = await kitchen(luis, customOrigin, accepted, "Received");
    shift.setClock("2026-12-04T18:02:00.000Z");
    await prep.goto(detailUrl(customOrigin, before.id));
    await changeButton(prep, before.pickupNumber, "Preparing").click();
    await expect(statusLabel(prep)).toHaveText("Preparing");
    await signOut(prep, customOrigin);
    await signIn(counter, customOrigin, shift, "elena");
    shift.setClock("2026-12-04T18:03:00.000Z");
    await counter.goto(detailUrl(customOrigin, before.id));
    await changeButton(counter, before.pickupNumber, "Ready").click();
    await expect(statusLabel(counter)).toHaveText("Ready");
    const ready = await kitchen(elena, customOrigin, accepted, "Ready");
    expect(ready.history.map(({ employeeName }) => employeeName)).toEqual([null, "Luis", "Elena"]);
    await signOut(counter, customOrigin);
    const tracking = await guest.newPage();
    await openOriginal(tracking, accepted);
    await verifyGuest(tracking, customOrigin, accepted, "Ready");
    changeAvailability(alternate, "sold-out");
    const saved = readFileSync(alternatePath);
    const operatorState = () =>
      readVerified(
        (db) => ({
          restaurant: db.prepare("SELECT * FROM restaurant").get(),
          dishes: db.prepare("SELECT * FROM dishes ORDER BY id").all(),
          accounts: db.prepare("SELECT * FROM employees ORDER BY id").all(),
          decisions: db.prepare("SELECT * FROM checkout_decisions").all(),
        }),
        alternate.config,
      );
    const savedState = operatorState();
    expect(savedState.dishes).toHaveLength(9);
    expect(savedState.accounts).toHaveLength(2);
    expect(savedState.decisions).toHaveLength(1);
    expect(savedState.dishes.find(({ id }) => id === "chicken-casado")?.available).toBe(0);

    const repeated = operatorCommand(alternate, "db:init");
    expect(repeated.status).toBe(0);
    expect(repeated.stdout).toContain("already complete");
    expect(readFileSync(alternatePath).equals(saved)).toBe(true);
    expect(readFileSync(credentials).equals(file)).toBe(true);
    await service.stop();
    shift.setClock("2026-12-04T18:04:00.000Z");
    service = await startShift(alternate, 3101, { host: "localhost", launcher: true });
    await signIn(prep, customOrigin, shift, "luis");
    await signIn(counter, customOrigin, shift, "elena");
    for (const staff of [luis, elena]) {
      expect(await kitchen(staff, customOrigin, accepted, "Ready")).toMatchObject({
        id: ready.id,
        revision: ready.revision,
        history: ready.history,
        allowedActions: ready.allowedActions,
        checkedAt: "2026-12-04T18:04:00.000Z",
      });
    }
    expect(operatorState()).toEqual(savedState);
    expect(
      (
        await luis.request
          .get(customOrigin + "/api/staff/orders?filter=All")
          .then((result) => result.json())
      ).rows,
    ).toHaveLength(1);
    await page.goto(customOrigin);
    await page.goto(receiptPath);
    await verifyGuest(page, customOrigin, accepted, "Ready");
    expect(
      (await page.getByRole("link", { name: "View progress" }).getAttribute("href")) ===
        accepted.trackingUrl,
    ).toBe(true);
    await openOriginal(tracking, accepted);
    await verifyGuest(tracking, customOrigin, accepted, "Ready");
    record("alternate populated repeat", {
      number: before.pickupNumber,
      status: "Ready",
      totalCRC: ready.totalCRC,
      history: ready.history.map(({ status, employeeName, occurredAt }) => [
        status,
        employeeName,
        localTime(occurredAt),
      ]),
      originalLinkMatched: true,
      sqliteBytesUnchangedByRepeat: true,
    });
  } finally {
    await service?.stop();
    await Promise.all([luis.close(), elena.close(), guest.close()]);
    shift.dispose();
  }
});
