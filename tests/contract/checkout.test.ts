import "../support/clock.ts";
import assert from "node:assert/strict";
import test from "node:test";

import { GET } from "../../src/app/api/checkout/outcome/route.ts";
import { POST } from "../../src/app/api/checkout/route.ts";
import {
  checkRequest,
  installRouteEnvironment,
  lunch,
  makeShift,
  newSecret,
  submitRequest,
} from "../support/shift.ts";

test("checkout canonicalizes requests and protocol errors preserve accepted and rejected decisions", async (t) => {
  const shift = makeShift();
  t.after(shift.dispose);
  installRouteEnvironment(shift);
  const acceptKey = newSecret();
  const rejectKey = newSecret();
  const before = await POST(submitRequest(acceptKey));
  const first = await before.json();
  assert.equal(before.status, 200);
  assert.match(before.headers.get("cache-control") ?? "", /no-store/);
  shift.setPrice("chicken-casado", 4600);
  const second = await (await POST(submitRequest(rejectKey))).json();
  assert.equal(second.outcome, "rejected");
  assert.equal(second.correction.issues[0].observedUnitCRC, 4600);
  const snapshot = shift.snapshot();
  const invalid = [
    { ...lunch, version: 2 },
    { ...lunch, rows: [] },
    { ...lunch, totalCRC: 10001 },
    { ...lunch, rows: [lunch.rows[0], lunch.rows[0]] },
    ...[0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, "2"].map((quantity) => ({
      ...lunch,
      rows: [{ ...lunch.rows[0], quantity }],
    })),
    { ...lunch, rows: [{ ...lunch.rows[0], subtotalCRC: 8999 }] },
  ];
  for (const key of [acceptKey, rejectKey]) {
    const variants = [
      [submitRequest(key, "{", "application/json", true), 400] as const,
      [submitRequest(key, lunch, "text/plain"), 415] as const,
      ...invalid.map((body) => [submitRequest(key, body), 400] as const),
    ];
    for (const [request, status] of variants) {
      const response = await POST(request);
      assert.equal(response.status, status);
      assert.match(response.headers.get("cache-control") ?? "", /no-store/);
      const body = await response.json();
      assert.equal(typeof body.correction, "string");
      assert.ok(!("outcome" in body || "summary" in body || "trackingUrl" in body));
    }
  }
  assert.equal((await POST(submitRequest("001"))).status, 401);
  assert.deepEqual(shift.snapshot(), snapshot);
  assert.deepEqual(await GET(checkRequest(acceptKey)).json(), first);
  assert.deepEqual(await GET(checkRequest(rejectKey)).json(), second);
  shift.setPrice("chicken-casado", 4500);
  assert.equal((await (await POST(submitRequest(newSecret()))).json()).outcome, "accepted");
});
