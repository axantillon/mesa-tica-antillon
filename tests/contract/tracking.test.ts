import assert from "node:assert/strict";
import { test } from "node:test";

import "../support/clock.ts";
import { POST as checkout } from "../../src/app/api/checkout/route.ts";
import { POST as change } from "../../src/app/api/staff/orders/[id]/changes/route.ts";
import { GET as detail } from "../../src/app/api/staff/orders/[id]/route.ts";
import { GET as queue } from "../../src/app/api/staff/orders/route.ts";
import * as tracking from "../../src/app/api/tracking/route.ts";
import {
  installRouteEnvironment,
  makeShift,
  newSecret,
  submitRequest,
  trackingPair,
} from "../support/shift.ts";
import { changeFields, login, params, staffRequest } from "../support/staff-route.ts";

test("the guest bearer grants only the matched public snapshot and no staff or write access", async (t) => {
  const shift = makeShift();
  t.after(shift.dispose);
  installRouteEnvironment(shift);
  const secret = newSecret();
  assert.equal((await checkout(submitRequest(secret))).ok, true);
  const { a, b } = trackingPair(shift);
  const staff = await login(shift, "elena");
  const before = shift.snapshot();
  const path = shift.config.origin + "/api/tracking";
  const request = (token?: string, query = "", cookie?: string, method = "GET") =>
    new Request(path + query, {
      method,
      headers: {
        ...(token && { Authorization: "Bearer " + token }),
        ...(cookie && { Cookie: cookie }),
      },
    });

  for (const [order, status, guidance] of [
    [
      a,
      "Ready",
      `Collect at the Mesa Tica pickup counter. Show your order number and pay at collection. Order number ${a.pickupNumber}.`,
    ],
    [
      b,
      "Received",
      "The restaurant received your order. Wait for Ready. You’ll pay at collection.",
    ],
  ] as const) {
    const { pickupNumber, submittedAt, totalCRC, lines, token } = order;
    const result = tracking.GET(request(token));
    assert.equal(result.status, 200);
    assert.equal(result.headers.get("cache-control"), "private, no-store");
    assert.deepEqual(await result.json(), {
      pickupNumber,
      submittedAt,
      totalCRC,
      lines,
      status,
      guidance,
      checkedAt: "2026-12-04T18:02:00.000Z",
    });
  }

  const error = async (response: Response, status: number, code: string) => {
    assert.equal(response.status, status);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.equal(await response.text(), JSON.stringify({ error: code }));
  };
  for (const token of [undefined, "broken", newSecret(), a.pickupNumber, "999", secret]) {
    await error(tracking.GET(request(token)), 401, "invalid-link");
  }
  await error(tracking.GET(request(undefined, "", staff.cookie)), 401, "invalid-link");
  await error(tracking.GET(request(a.token, "?order=" + b.pickupNumber)), 400, "invalid-request");
  await error(tracking.GET(request(undefined, "?token=" + a.token)), 400, "invalid-request");
  for (const method of ["POST", "PUT", "PATCH", "DELETE"] as const) {
    await error(tracking[method](), 405, "method-not-allowed");
  }

  const headers = { Authorization: "Bearer " + a.token };
  const ticket = "orders/ticket-" + b.id;
  const context = params("ticket-" + b.id);
  const denied = async (response: Response | Promise<Response>) => {
    const result = await response;
    assert.equal(result.status, 401);
    assert.deepEqual(Object.keys(await result.json()), ["error"]);
  };
  await denied(queue(staffRequest("orders", { headers })));
  await denied(detail(staffRequest(ticket, { headers }), context));
  for (const target of ["Preparing", "Cancelled"] as const) {
    await denied(
      change(
        staffRequest(ticket + "/changes", {
          headers,
          body: changeFields(staff, 0, target),
        }),
        context,
      ),
    );
  }
  await denied(
    change(
      staffRequest(ticket + "/changes", {
        headers,
        body: { ...changeFields(staff, 0, "Preparing"), name: "edited dish" },
      }),
      context,
    ),
  );
  assert.equal(JSON.stringify(shift.snapshot()) === JSON.stringify(before), true);

  shift.run("UPDATE restaurant SET demo_label = ''");
  await error(tracking.GET(request(a.token)), 503, "unavailable");
  await error(tracking.GET(request(newSecret())), 503, "unavailable");
  await error(tracking.GET(request("999")), 401, "invalid-link");
});
