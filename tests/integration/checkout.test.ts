import "../support/clock.ts";
import assert from "node:assert/strict";
import test from "node:test";

import { decideCheckout } from "../../src/ordering/checkout-decision.ts";
import { acceptedTicket } from "../../src/orders/accepted-order.ts";
import {
  closedTime,
  digestOf,
  installRouteEnvironment,
  lunch,
  makeShift,
  newSecret,
  openingTime,
} from "../support/shift.ts";

test("accepted pickup number identifies exact reviewed snapshots and the only revision-zero event", (t) => {
  const shift = makeShift();
  t.after(shift.dispose);
  installRouteEnvironment(shift);
  shift.setClock(openingTime);
  const key = digestOf(newSecret());
  const result = decideCheckout(key, lunch, shift.config);
  assert.equal(result.outcome, "accepted");
  assert.equal(result.summary.submittedAt, openingTime);
  assert.equal(result.summary.totalCRC, 10000);
  const snapshot = shift.snapshot();
  const id = shift.inspect((db) =>
    Number(
      db.prepare("SELECT id FROM orders WHERE pickup_number=?").get(result.summary.pickupNumber)
        ?.id,
    ),
  );
  assert.deepEqual(shift.inspect((db) => acceptedTicket(db, id)).rows, lunch.rows);
  assert.deepEqual(
    snapshot.order_events.map((event) => [
      event.status,
      event.revision,
      event.source,
      event.occurred_at,
    ]),
    [["Received", 0, "checkout", openingTime]],
  );
  assert.equal(snapshot.checkout_decisions.length, 1);
  assert.equal(snapshot.checkout_decisions[0].order_id, id);
  shift.run(
    "UPDATE dishes SET name='New chicken', unit_crc=4600, available=0 WHERE id='chicken-casado'; DELETE FROM dishes WHERE id='iced-tea'",
  );
  assert.deepEqual(decideCheckout(key, lunch, shift.config), result);
  assert.deepEqual(shift.snapshot(), snapshot);
  const second = decideCheckout(digestOf(newSecret()), lunch, shift.config);
  assert.equal(second.outcome, "rejected");
  assert.deepEqual(
    second.correction.issues.map((issue) => issue.reasons),
    [["renamed", "repriced", "sold-out"], ["removed"]],
  );
  assert.equal(shift.snapshot().order_events.length, 1);
});

for (const [label, sql, expected] of [
  ["increase", "UPDATE dishes SET unit_crc = 4600 WHERE id = 'chicken-casado'", ["repriced"]],
  ["decrease", "UPDATE dishes SET unit_crc = 4400 WHERE id = 'chicken-casado'", ["repriced"]],
  [
    "offsetting changes",
    "UPDATE dishes SET unit_crc = CASE id WHEN 'chicken-casado' THEN 4600 ELSE 800 END WHERE id IN ('chicken-casado','iced-tea')",
    ["repriced", "repriced"],
  ],
  ["sold out", "UPDATE dishes SET available=0 WHERE id='chicken-casado'", ["sold-out"]],
  ["removed", "DELETE FROM dishes WHERE id='chicken-casado'", ["removed"]],
  ["closed", "", []],
] as const) {
  test(`${label} records a final correction without accepting any part of the basket`, (t) => {
    const shift = makeShift();
    t.after(shift.dispose);
    installRouteEnvironment(shift);
    if (sql) shift.run(sql);
    else shift.setClock(closedTime);
    const key = digestOf(newSecret());
    const result = decideCheckout(key, lunch, shift.config);
    assert.equal(result.outcome, "rejected");
    assert.deepEqual(
      result.correction.issues.flatMap((issue) => issue.reasons),
      expected,
    );
    assert.equal(result.correction.closed, !sql);
    const recorded = shift.snapshot();
    assert.equal(recorded.checkout_decisions.length, 1);
    assert.equal(
      recorded.orders.length + recorded.order_lines.length + recorded.order_events.length,
      0,
    );
    if (label === "sold out") {
      shift.setAvailable("chicken-casado", true);
      assert.deepEqual(decideCheckout(key, lunch, shift.config), result);
      assert.deepEqual(shift.snapshot(), recorded);
      const fresh = decideCheckout(digestOf(newSecret()), lunch, shift.config);
      assert.equal(fresh.outcome, "accepted");
      assert.equal(shift.snapshot().orders.length, 1);
    }
  });
}
