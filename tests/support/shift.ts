import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import {
  copyFileSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { initialize } from "../../src/operations/init.ts";
import type { Basket, Status } from "../../src/ordering/types.ts";
import { insertAcceptedOrder } from "../../src/orders/accepted-order.ts";

export const lunch: Basket = {
  version: 1,
  rows: [
    {
      dishId: "chicken-casado",
      name: "Chicken casado",
      quantity: 2,
      unitCRC: 4500,
      subtotalCRC: 9000,
    },
    { dishId: "iced-tea", name: "Iced tea", quantity: 1, unitCRC: 1000, subtotalCRC: 1000 },
  ],
  totalCRC: 10000,
};
export const secondLunch: Basket = {
  version: 1,
  rows: [
    { ...lunch.rows[0], quantity: 1, subtotalCRC: 4500 },
    { ...lunch.rows[1], quantity: 2, subtotalCRC: 2000 },
  ],
  totalCRC: 6500,
};

export const openTime = "2026-12-04T18:00:00.000Z";
export const openingTime = "2026-12-04T16:00:00.000Z";
export const lateTime = "2026-12-05T02:59:00.000Z";
export const closedTime = "2026-12-05T03:00:00.000Z";
export const newSecret = () => randomBytes(32).toString("base64url");
export const digestOf = (secret: string) => createHash("sha256").update(secret).digest("hex");

export function tempRoot() {
  return mkdtempSync(join(tmpdir(), "mesa-shift-"));
}

export function makeShift() {
  const root = tempRoot();
  const base = join(root, "installed.sqlite");
  const path = join(root, "shift.sqlite");
  const clock = join(root, "clock");
  const config = {
    root,
    dbPath: path,
    origin: "http://127.0.0.1:3000",
    hosted: false,
    secureCookies: false,
    host: "127.0.0.1",
    port: 3000,
  };
  initialize({ ...config, dbPath: base }, {});
  copyFileSync(base, path);
  const setClock = (instant: string) => {
    writeFileSync(clock + ".next", instant);
    renameSync(clock + ".next", clock);
  };
  setClock(openTime);
  const inspect = <T>(read: (db: DatabaseSync) => T, mode: "ro" | "rw" = "ro") => {
    const db = new DatabaseSync(`file:${path}?mode=${mode}`, { timeout: 1000 });
    try {
      return read(db);
    } finally {
      db.close();
    }
  };
  return {
    root,
    path,
    clock,
    config,
    inspect,
    setClock,
    dispose: () => rmSync(root, { recursive: true, force: true }),
    detach: () => renameSync(path, path + ".saved"),
    reattach: () => renameSync(path + ".saved", path),
    snapshot: () =>
      inspect((db) =>
        Object.fromEntries(
          ["orders", "order_lines", "order_events", "checkout_decisions"].map((table) => [
            table,
            db.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all(),
          ]),
        ),
      ),
    setPrice: (dish: string, amount: number) =>
      inspect(
        (db) => db.prepare("UPDATE dishes SET unit_crc=? WHERE id=?").run(amount, dish),
        "rw",
      ),
    setAvailable: (dish: string, available: boolean) =>
      inspect(
        (db) => db.prepare("UPDATE dishes SET available=? WHERE id=?").run(Number(available), dish),
        "rw",
      ),
    run: (sql: string) => inspect((db) => db.exec(sql), "rw"),
    setStatus: (pickup: string, next: Status, reason?: string) =>
      inspect((db) => {
        db.exec("BEGIN IMMEDIATE");
        const ticket = db
          .prepare("SELECT id, revision, status FROM orders WHERE pickup_number=?")
          .get(pickup);
        if (!ticket) throw new Error("Fixture order missing");
        const revision = Number(ticket.revision) + 1;
        db.prepare("UPDATE orders SET status=?, revision=? WHERE id=?").run(
          next,
          revision,
          ticket.id,
        );
        db.prepare("INSERT INTO order_events VALUES (?,?,?,?,?,'employee','luis',?)").run(
          ticket.id,
          revision,
          ticket.status,
          next,
          openTime,
          reason ?? null,
        );
        db.exec("COMMIT");
      }, "rw"),
  };
}

export type Shift = ReturnType<typeof makeShift>;

export function trackingPair(shift: Shift) {
  const place = (basket: Basket, submittedAt: string) => {
    const order = shift.inspect((db) => {
      db.exec("BEGIN IMMEDIATE");
      const id = insertAcceptedOrder(db, basket, submittedAt);
      const token = String(
        db.prepare("SELECT tracking_token FROM orders WHERE id = ?").get(id)?.tracking_token,
      );
      db.exec("COMMIT");
      return { id, token };
    }, "rw");
    return {
      ...order,
      pickupNumber: String(order.id).padStart(3, "0"),
      submittedAt,
      totalCRC: basket.totalCRC,
      lines: basket.rows.map(({ name, quantity, unitCRC, subtotalCRC }) => ({
        name,
        quantity,
        unitCRC,
        subtotalCRC,
      })),
    };
  };
  const a = place(lunch, openTime);
  const b = place(secondLunch, "2026-12-04T18:01:00.000Z");
  shift.setStatus(a.pickupNumber, "Preparing");
  shift.setStatus(a.pickupNumber, "Ready");
  shift.setClock("2026-12-04T18:02:00.000Z");
  return { a, b };
}

export type TrackingFixture = ReturnType<typeof trackingPair>["a"];

export function staffCredentials(shift: Shift, login: "luis" | "elena") {
  const saved = readFileSync(join(shift.root, ".local", "staff-accounts.txt"), "utf8");
  const password = new RegExp(`^${login}: ([\\w-]+)$`, "m").exec(saved)?.[1];
  if (!password) throw new Error("Isolated employee credentials unavailable");
  return { login, password };
}

export function installRouteEnvironment(shift: Shift) {
  process.env.MESA_DB_PATH = shift.path;
  process.env.MESA_PUBLIC_ORIGIN = shift.config.origin;
  process.env.TEST_SHIFT_CLOCK = shift.clock;
}

export function submitRequest(
  secret: string,
  basket: unknown = lunch,
  media = "application/json",
  raw = false,
) {
  return new Request("http://127.0.0.1:3000/api/checkout", {
    method: "POST",
    headers: { "Content-Type": media, Authorization: `Bearer ${secret}` },
    body: raw ? String(basket) : JSON.stringify(basket),
  });
}

export function checkRequest(secret: string, query = "") {
  return new Request(`http://127.0.0.1:3000/api/checkout/outcome${query}`, {
    headers: { Authorization: `Bearer ${secret}` },
  });
}

async function freePort() {
  const server = createServer();
  await new Promise<void>((yes, no) => server.listen(0, "127.0.0.1", yes).on("error", no));
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("Loopback port could not be assigned");
  const { port } = address;
  await new Promise<void>((yes, no) => server.close((error) => (error ? no(error) : yes())));
  return port;
}

export async function startShift(
  shift: Shift,
  port = 0,
  settings: { host?: string; path?: string; launcher?: boolean } = {},
) {
  const actual = port || (await freePort());
  const host = settings.host ?? "127.0.0.1";
  const origin = `http://${host}:${actual}`;
  const options = [
    settings.launcher ? "src/operations/launch.ts" : "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    host,
    "--port",
    String(actual),
  ];
  const child = spawn(process.execPath, options, {
    env: {
      ...process.env,
      MESA_HOST: host,
      PORT: String(actual),
      MESA_PUBLIC_ORIGIN: origin,
      MESA_DB_PATH: settings.path ?? shift.path,
      TEST_SHIFT_CLOCK: shift.clock,
      NODE_OPTIONS: "--import=./tests/support/clock.ts",
      NEXT_TELEMETRY_DISABLED: "1",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (chunk) => {
      output = (output + String(chunk)).slice(-16_384);
    });
  const stop = async () => {
    if (child.exitCode !== null || child.signalCode !== null) return;
    const ended = once(child, "exit");
    // A test may leave a deliberately stalled request on the listener.
    const force = setTimeout(() => {
      child.kill("SIGKILL");
    }, 1000);
    try {
      child.kill();
      await ended;
    } finally {
      clearTimeout(force);
    }
  };
  for (let attempt = 0; attempt < 100; attempt++) {
    if (child.exitCode !== null) break;
    try {
      await fetch(origin + "/api/menu", { signal: AbortSignal.timeout(500) });
      return { origin, stop, port: actual, output: () => output };
    } catch {
      await new Promise((ready) => setTimeout(ready, 50));
    }
  }
  await stop();
  throw new Error("The isolated production listener did not start.");
}
