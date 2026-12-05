import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

import "../support/clock.ts";
import * as change from "../../src/app/api/staff/orders/[id]/changes/route.ts";
import * as detail from "../../src/app/api/staff/orders/[id]/route.ts";
import * as queue from "../../src/app/api/staff/orders/route.ts";
import * as session from "../../src/app/api/staff/session/route.ts";
import * as signOut from "../../src/app/api/staff/sign-out/route.ts";
import { openVerified, lockTimeout } from "../../src/db/open.ts";
import {
  installRouteEnvironment,
  makeShift,
  newSecret,
  openTime,
  staffCredentials,
} from "../support/shift.ts";
import {
  changeFields,
  currentTicket,
  fixture,
  login,
  params,
  readTicket,
  staffRequest,
  ticketState,
  writeTicket,
} from "../support/staff-route.ts";

test("staff sign-in and empty queue have explicit request and access boundaries", async (t) => {
  const shift = makeShift();
  t.after(shift.dispose);
  installRouteEnvironment(shift);
  const origin = shift.config.origin;
  const url = origin + "/api/staff/session";
  const post = (body: string, media = "application/json", from = origin) =>
    session.POST(
      new Request(url, { method: "POST", headers: { Origin: from, "Content-Type": media }, body }),
    );
  assert.equal((await post("{")).status, 400);
  assert.equal((await post("{}", "text/plain")).status, 415);
  assert.equal((await post("{}", "application/json", "https://elsewhere.invalid")).status, 403);
  const authenticated = await post(JSON.stringify(staffCredentials(shift, "luis")));
  assert.equal(authenticated.status, 200);
  const cookie = authenticated.headers.get("set-cookie")?.split(";")[0] ?? "";
  const read = (query = "", value = cookie) =>
    queue.GET(new Request(origin + "/api/staff/orders" + query, { headers: { Cookie: value } }));
  assert.equal((await read("", "")).status, 401);
  assert.equal((await read("?filter=Unknown")).status, 400);
  assert.equal((await read("?filter=All&filter=All")).status, 400);
  const loaded = await read("?filter=All");
  assert.equal(loaded.status, 200);
  assert.equal(loaded.headers.get("cache-control"), "private, no-store");
  const snapshot = await loaded.json();
  assert.equal(snapshot.filter, "All");
  assert.deepEqual(snapshot.rows, []);
  assert.ok(Number.isFinite(Date.parse(snapshot.checkedAt)));
});

test("protected routes reject missing permission and malformed requests without changing accepted work", async (t) => {
  const shift = makeShift();
  t.after(shift.dispose);
  installRouteEnvironment(shift);
  shift.setClock(openTime);
  const id = fixture(shift);
  const luis = await login(shift, "luis");
  const elena = await login(shift, "elena");
  const initial = ticketState(shift, id);
  const legitimate = changeFields(luis, 0, "Preparing");
  const path = "orders/" + id;
  const wrongOrigin = "https://other.invalid";
  const rejection = async (reply: Response | Promise<Response>, status: number) => {
    const response = await reply;
    assert.equal(response.status, status);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.deepEqual(Object.keys(await response.json()), ["error"]);
    assert.deepEqual(ticketState(shift, id), initial);
    assert.equal((await currentTicket(id, luis.cookie)).revision, 0);
  };

  const guestToken = shift.inspect(
    (db) => db.prepare("SELECT tracking_token FROM orders").get()?.tracking_token,
  );
  for (const credential of [undefined, String(guestToken), newSecret(), "001"]) {
    const headers = credential ? { Authorization: "Bearer " + credential } : undefined;
    await rejection(queue.GET(staffRequest("orders", { headers })), 401);
    await rejection(detail.GET(staffRequest(path, { headers }), params(id)), 401);
    await rejection(
      change.POST(staffRequest(path + "/changes", { headers, body: legitimate }), params(id)),
      401,
    );
  }
  const checkElena = async (expected: number) => {
    await rejection(queue.GET(staffRequest("orders", { cookie: elena.cookie })), expected);
    await rejection(readTicket(id, elena.cookie), expected);
    await rejection(writeTicket(id, elena.cookie, changeFields(elena, 0, "Preparing")), expected);
  };
  shift.run("UPDATE employees SET enabled=0 WHERE id='elena'");
  await checkElena(403);
  shift.run(
    "UPDATE employees SET enabled=1 WHERE id='elena'; UPDATE staff_sessions SET expires_at='2026-12-04T17:00:00.000Z' WHERE employee_id='elena'",
  );
  await checkElena(401);
  const fresh = await login(shift, "elena");
  const logout = await signOut.POST(staffRequest("sign-out", { cookie: fresh.cookie, body: {} }));
  assert.equal(logout.status, 204);
  assert.match(logout.headers.get("set-cookie") ?? "", /Max-Age=0/);
  await rejection(readTicket(id, fresh.cookie), 401);

  for (const [route, name] of [
    [session, "session"],
    [signOut, "sign-out"],
  ] as const) {
    await rejection(route.POST(staffRequest(name, { body: "{", raw: true })), 400);
    await rejection(route.POST(staffRequest(name, { body: {}, media: "text/plain" })), 415);
    await rejection(route.POST(staffRequest(name, { body: {}, from: wrongOrigin })), 403);
    await rejection(route.POST(staffRequest(name, { body: {}, query: "?unexpected=yes" })), 400);
    await rejection(route.GET(), 405);
  }
  const changeRequest = (options: Parameters<typeof staffRequest>[1], ticket = id) =>
    change.POST(
      staffRequest(path + "/changes", { cookie: luis.cookie, ...options }),
      params(ticket),
    );
  await rejection(changeRequest({ body: "{}", raw: true, media: "text/plain" }), 415);
  await rejection(changeRequest({ body: "{", raw: true }), 400);
  await rejection(changeRequest({ body: legitimate, from: wrongOrigin }), 403);
  await rejection(changeRequest({ body: legitimate, query: "?unexpected=yes" }), 400);
  await rejection(changeRequest({ body: legitimate }, "001"), 400);
  await rejection(changeRequest({ body: legitimate }, "ticket-9007199254740992"), 400);
  await rejection(
    detail.GET(staffRequest(path, { cookie: luis.cookie, query: "?unexpected=yes" }), params(id)),
    400,
  );
  await rejection(detail.GET(staffRequest(path, { cookie: luis.cookie }), params("001")), 400);
  await rejection(queue.PATCH(), 405);
  await rejection(detail.POST(), 405);
  await rejection(change.GET(), 405);
  await rejection(
    queue.GET(staffRequest("orders", { cookie: luis.cookie, query: "?other=All" })),
    400,
  );
  for (const body of [
    { ...legitimate, employeeId: "elena" },
    { ...legitimate, occurredAt: openTime },
    { ...legitimate, expectedRevision: -1 },
    { ...legitimate, expectedRevision: 0.1 },
    { ...legitimate, expectedRevision: "0" },
    { ...legitimate, expectedRevision: 2 ** 53 },
    { ...legitimate, target: "Cooking" },
    { ...legitimate, reason: "A reason" },
    { ...legitimate, confirmed: true },
    { ...legitimate, target: "Cancelled", reason: "No power" },
  ])
    await rejection(changeRequest({ body }), 400);
  await rejection(changeRequest({ body: { ...legitimate, sessionId: fresh.sessionId } }), 403);
  assert.equal((await writeTicket(id, luis.cookie, legitimate)).status, 200);
  assert.equal((await currentTicket(id, luis.cookie)).status, "Preparing");
});

test("provisioned password verification, cookie scope, generic throttle and bounded service failure", async (t) => {
  const shift = makeShift();
  t.after(shift.dispose);
  installRouteEnvironment(shift);
  shift.setClock("2026-12-04T18:10:00.000Z");
  const attempt = (name: string) =>
    session.POST(staffRequest("session", { body: { login: name, password: newSecret() } }));
  const known = await attempt("luis");
  const unknown = await attempt("unknown");
  assert.equal(known.status, 401);
  assert.equal(unknown.status, 401);
  assert.deepEqual(await known.json(), await unknown.json());
  for (let remaining = 4; remaining > 0; remaining--) {
    assert.equal((await attempt("luis")).status, 401);
    assert.equal((await attempt("unknown")).status, 401);
  }
  assert.equal((await attempt("luis")).status, 429);
  assert.equal((await attempt("unknown")).status, 429);
  shift.setClock("2026-12-04T18:11:00.000Z");
  const lucid = staffCredentials(shift, "luis");
  const reply = await session.POST(staffRequest("session", { body: lucid }));
  assert.equal(reply.status, 200);
  const cookie = reply.headers.get("set-cookie") ?? "";
  assert.match(cookie, /Path=\/; HttpOnly; SameSite=Strict; Max-Age=28800$/);
  assert.equal(/domain=|; secure/i.test(cookie), false);
  const info = await reply.json();
  assert.equal(info.expiresAt, "2026-12-05T02:11:00.000Z");
  const row = shift.inspect((db) =>
    db
      .prepare("SELECT digest, public_id FROM staff_sessions WHERE public_id=?")
      .get(info.sessionId),
  );
  assert.ok(/^[a-f0-9]{64}$/.test(String(row?.digest)));
  assert.equal(cookie.includes(String(row?.digest)), false);

  const verified = openVerified(shift.config, false);
  try {
    assert.equal(verified.prepare("PRAGMA foreign_keys").get()?.foreign_keys, 1);
    assert.equal(verified.prepare("PRAGMA synchronous").get()?.synchronous, 2);
    assert.equal(verified.prepare("PRAGMA busy_timeout").get()?.timeout, lockTimeout);
  } finally {
    verified.close();
  }

  const auth = { ...info, cookie: cookie.split(";")[0] };
  const id = fixture(shift);
  const before = ticketState(shift, id);
  const lock = new DatabaseSync(shift.path);
  try {
    lock.exec("BEGIN IMMEDIATE");
    const now = performance.now();
    const blocked = await writeTicket(id, auth.cookie, changeFields(auth, 0, "Preparing"));
    assert.equal(blocked.status, 503);
    assert.ok(performance.now() - now < 2000);
    const admin = await session.POST(
      staffRequest("session", { body: staffCredentials(shift, "elena") }),
    );
    assert.equal(admin.status, 503);
    assert.deepEqual(Object.keys(await admin.json()), ["error"]);
    lock.exec("ROLLBACK");
  } finally {
    lock.close();
  }
  assert.deepEqual(ticketState(shift, id), before);
  assert.equal(
    (await writeTicket(id, auth.cookie, changeFields(auth, 0, "Preparing"))).status,
    200,
  );
});
