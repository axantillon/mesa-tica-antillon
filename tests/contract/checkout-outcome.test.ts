import "../support/clock.ts";
import assert from "node:assert/strict";
import test from "node:test";

import { GET } from "../../src/app/api/checkout/outcome/route.ts";
import { POST } from "../../src/app/api/checkout/route.ts";
import {
  checkRequest,
  installRouteEnvironment,
  makeShift,
  newSecret,
  submitRequest,
} from "../support/shift.ts";

test("outcome requires the exact attempt bearer and is read-only for both absence and saved outcomes", async (t) => {
  const shift = makeShift();
  t.after(shift.dispose);
  installRouteEnvironment(shift);
  const secret = newSecret();
  assert.deepEqual(await GET(checkRequest(secret)).json(), { outcome: "unknown" });
  assert.equal(shift.snapshot().checkout_decisions.length, 0);
  const order = await (await POST(submitRequest(secret))).json();
  assert.equal(order.outcome, "accepted");
  const before = shift.snapshot();
  const missing = GET(new Request("http://127.0.0.1:3000/api/checkout/outcome"));
  assert.equal(missing.status, 401);
  assert.deepEqual(await missing.json(), { error: "invalid-credential" });
  for (const key of ["", "invalid", order.summary.pickupNumber]) {
    const response = GET(checkRequest(key));
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { error: "invalid-credential" });
  }
  const unknown = GET(checkRequest(newSecret()));
  assert.equal(unknown.status, 200);
  assert.match(unknown.headers.get("cache-control") ?? "", /no-store/);
  assert.deepEqual(await unknown.json(), { outcome: "unknown" });
  assert.equal(GET(checkRequest(secret, "?pickupNumber=001")).status, 400);
  assert.deepEqual(await GET(checkRequest(secret)).json(), order);
  assert.deepEqual(shift.snapshot(), before);
});
