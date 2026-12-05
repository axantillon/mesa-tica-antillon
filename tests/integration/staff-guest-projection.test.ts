import assert from "node:assert/strict";
import { test } from "node:test";

import "../support/clock.ts";
import { guestSummary } from "../../src/orders/guest-summary.ts";
import { statuses } from "../../src/staff/types.ts";
import { installRouteEnvironment, makeShift } from "../support/shift.ts";
import { changeFields, fixture, login, writeTicket } from "../support/staff-route.ts";

test("guest projection shares committed fulfillment and exact reason using an explicit public field list", async (t) => {
  const shift = makeShift();
  t.after(shift.dispose);
  installRouteEnvironment(shift);
  const elena = await login(shift, "elena");
  const publicFields = ["guidance", "lines", "pickupNumber", "status", "submittedAt", "totalCRC"];
  for (const status of statuses) {
    const id = fixture(shift, status);
    const read = () => shift.inspect((db) => guestSummary(db, Number(id.slice(7))));
    const summary = read();
    assert.equal(summary.status, status);
    assert.deepEqual(
      Object.keys(summary).sort(),
      [
        ...publicFields,
        ...(status === "Cancelled" ? ["cancellationReason", "demoContact"] : []),
      ].sort(),
    );
    for (const line of summary.lines) {
      assert.deepEqual(Object.keys(line).sort(), ["name", "quantity", "subtotalCRC", "unitCRC"]);
    }
    if (status === "Cancelled" || status === "Collected")
      assert.doesNotMatch(summary.guidance, /pay|collect at/i);
    if (status === "Received" || status === "Preparing" || status === "Ready") {
      const exact = "  The oven failed.\nThe kitchen cannot finish this meal.  ";
      const change = changeFields(elena, statuses.indexOf(status), "Cancelled", exact);
      assert.equal(
        (await writeTicket(id, elena.cookie, { ...change, confirmed: false })).status,
        422,
      );
      assert.deepEqual(read(), summary);
      assert.equal((await writeTicket(id, elena.cookie, change)).status, 200);
      const next = read();
      assert.equal(next.status, "Cancelled");
      assert.equal(next.cancellationReason, exact);
      assert.ok(next.demoContact?.label);
      assert.deepEqual(next.lines, summary.lines);
    }
  }
});
