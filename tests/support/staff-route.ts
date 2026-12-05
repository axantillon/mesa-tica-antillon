import assert from "node:assert/strict";

import * as change from "../../src/app/api/staff/orders/[id]/changes/route.ts";
import * as detail from "../../src/app/api/staff/orders/[id]/route.ts";
import * as signIn from "../../src/app/api/staff/session/route.ts";
import type { Status } from "../../src/ordering/types.ts";
import { insertAcceptedOrder } from "../../src/orders/accepted-order.ts";
import { staffTicketId } from "../../src/staff/types.ts";
import type { StaffDetail, StaffIdentity } from "../../src/staff/types.ts";
import { lunch, openTime, staffCredentials } from "./shift.ts";
import type { Shift } from "./shift.ts";

export const origin = "http://127.0.0.1:3000";
export type Login = "luis" | "elena";
export type StaffAuth = StaffIdentity & { cookie: string };

export function staffRequest(
  path: string,
  {
    cookie,
    body,
    query = "",
    media = "application/json",
    from = origin,
    raw = false,
    method,
    headers,
  }: {
    cookie?: string;
    body?: unknown;
    query?: string;
    media?: string;
    from?: string;
    raw?: boolean;
    method?: string;
    headers?: HeadersInit;
  } = {},
) {
  const fields = new Headers(headers);
  if (cookie) fields.set("Cookie", cookie);
  if (body !== undefined) {
    fields.set("Content-Type", media);
    fields.set("Origin", from);
  }
  return new Request(origin + "/api/staff/" + path + query, {
    method: method ?? (body === undefined ? "GET" : "POST"),
    headers: fields,
    body: body === undefined ? undefined : raw ? String(body) : JSON.stringify(body),
  });
}

export async function login(shift: Shift, employee: Login) {
  const result = await signIn.POST(
    staffRequest("session", { body: staffCredentials(shift, employee) }),
  );
  assert.equal(result.status, 200);
  const cookie = result.headers.get("set-cookie")?.split(";")[0];
  assert.ok(cookie);
  const identity = (await result.json()) as StaffIdentity;
  return { ...identity, cookie };
}

export const params = (id: string) => ({ params: Promise.resolve({ id }) });

export function readTicket(id: string, cookie: string) {
  return detail.GET(staffRequest("orders/" + id, { cookie }), params(id));
}

export async function currentTicket(id: string, cookie: string): Promise<StaffDetail> {
  const response = await readTicket(id, cookie);
  assert.equal(response.status, 200);
  return response.json();
}

export function writeTicket(id: string, cookie: string, body: unknown) {
  return change.POST(staffRequest("orders/" + id + "/changes", { cookie, body }), params(id));
}

export function changeFields(
  auth: StaffAuth,
  expectedRevision: number,
  target: Status,
  reason = "  Kitchen equipment failed.\nPickup is unavailable.  ",
) {
  return {
    sessionId: auth.sessionId,
    expectedRevision,
    target,
    ...(target === "Cancelled" && { reason, confirmed: true }),
  };
}

const pathTo: Record<Status, Status[]> = {
  Received: [],
  Preparing: ["Preparing"],
  Ready: ["Preparing", "Ready"],
  Collected: ["Preparing", "Ready", "Collected"],
  Cancelled: ["Cancelled"],
};

export function fixture(
  shift: Shift,
  status: Status = "Received",
  submittedAt = openTime,
  pickupNumber?: string,
  basket = lunch,
) {
  const id = shift.inspect((db) => {
    db.exec("BEGIN IMMEDIATE");
    const key = insertAcceptedOrder(db, basket, submittedAt);
    if (pickupNumber) {
      const token = db
        .prepare("SELECT tracking_token FROM orders WHERE id = ?")
        .get(key)?.tracking_token;
      db.exec("DROP TRIGGER orders_fixed_terms");
      db.prepare("UPDATE orders SET pickup_number = ? WHERE id = ? AND tracking_token = ?").run(
        pickupNumber,
        key,
        token ?? null,
      );
      db.exec(`CREATE TRIGGER orders_fixed_terms BEFORE UPDATE OF id, pickup_number, submitted_at, total_crc, tracking_token ON orders
        BEGIN SELECT RAISE(ABORT, 'Accepted terms are immutable'); END;`);
    }
    db.exec("COMMIT");
    return key;
  }, "rw");
  const number = pickupNumber ?? String(id).padStart(3, "0");
  for (const next of pathTo[status])
    shift.setStatus(number, next, next === "Cancelled" ? "Fixture closure." : undefined);
  return staffTicketId(id);
}

export function ticketState(shift: Shift, id: string) {
  const key = Number(id.slice(7));
  return shift.inspect((db) => ({
    order: db
      .prepare(
        "SELECT pickup_number, submitted_at, status, revision, total_crc FROM orders WHERE id = ?",
      )
      .get(key),
    lines: db
      .prepare(
        "SELECT name, quantity, unit_crc, subtotal_crc FROM order_lines WHERE order_id = ? ORDER BY position",
      )
      .all(key),
    history: db.prepare("SELECT * FROM order_events WHERE order_id = ? ORDER BY revision").all(key),
  }));
}
