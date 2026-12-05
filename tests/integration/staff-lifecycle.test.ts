import assert from "node:assert/strict";
import { test } from "node:test";

import "../support/clock.ts";
import { statuses } from "../../src/staff/types.ts";
import { closedTime, installRouteEnvironment, makeShift } from "../support/shift.ts";
import {
  changeFields,
  currentTicket,
  fixture,
  login,
  ticketState,
  writeTicket,
} from "../support/staff-route.ts";

const allowed = new Set([
  "Received:Preparing",
  "Received:Cancelled",
  "Preparing:Ready",
  "Preparing:Cancelled",
  "Ready:Collected",
  "Ready:Cancelled",
]);

test("five-by-five lifecycle matrix and rollback against the installed file after close", async (t) => {
  const shift = makeShift();
  t.after(shift.dispose);
  installRouteEnvironment(shift);
  shift.setClock(closedTime);
  const elena = await login(shift, "elena");
  let permitted = 0;
  for (const source of statuses) {
    for (const target of statuses) {
      const id = fixture(shift, source);
      const before = ticketState(shift, id);
      const revision = Number(before.order?.revision);
      const fields = changeFields(elena, revision, target);
      const reply = await writeTicket(id, elena.cookie, fields);
      const expected = allowed.has(source + ":" + target);
      assert.equal(reply.status, expected ? 200 : 422);
      const after = ticketState(shift, id);
      if (!expected) {
        assert.deepEqual(after, before);
        continue;
      }
      permitted++;
      const detail = await reply.json();
      assert.equal(detail.revision, revision + 1);
      assert.equal(detail.status, target);
      assert.equal(detail.checkedAt, closedTime);
      assert.deepEqual(after.lines, before.lines);
      assert.deepEqual(after.history.slice(0, -1), before.history);
      assert.deepEqual({ ...after.order, status: source, revision }, { ...before.order });
      const event = after.history.at(-1);
      assert.equal(event?.status, target);
      assert.equal(event?.previous_status, source);
      assert.equal(event?.employee_id, "elena");
      assert.equal(event?.occurred_at, closedTime);
      assert.equal(event?.reason, "reason" in fields ? fields.reason : null);
    }
  }
  assert.equal(permitted, 6);

  const preparation = ["Received", "Preparing", "Ready", "Collected"] as const;
  for (const [index, status] of preparation.slice(0, -1).entries()) {
    const retained = fixture(shift, status);
    for (const [position, target] of preparation.slice(index + 1).entries()) {
      const reply = await writeTicket(
        retained,
        elena.cookie,
        changeFields(elena, index + position, target),
      );
      assert.equal(reply.status, 200);
    }
    const finished = await currentTicket(retained, elena.cookie);
    assert.equal(finished.status, "Collected");
    assert.equal(finished.history.length, 4);
  }

  const id = fixture(shift);
  const before = ticketState(shift, id);
  for (const [reason, confirmed] of [
    [" \n ", true],
    ["Equipment failed.", false],
  ]) {
    const invalid = await writeTicket(id, elena.cookie, {
      ...changeFields(elena, 0, "Cancelled"),
      reason,
      confirmed,
    });
    assert.equal(invalid.status, 422);
    assert.deepEqual(ticketState(shift, id), before);
  }
  shift.run(
    "CREATE TRIGGER stop_event BEFORE INSERT ON order_events WHEN NEW.revision > 0 BEGIN SELECT RAISE(ABORT, 'event unavailable'); END",
  );
  assert.equal(
    (await writeTicket(id, elena.cookie, changeFields(elena, 0, "Preparing"))).status,
    503,
  );
  assert.deepEqual(ticketState(shift, id), before);
  shift.run("DROP TRIGGER stop_event");
  shift.setClock("2026-12-05T03:01:00.000Z");
  assert.equal((await currentTicket(id, elena.cookie)).checkedAt, "2026-12-05T03:01:00.000Z");
  assert.equal(
    (await writeTicket(id, elena.cookie, changeFields(elena, 0, "Preparing"))).status,
    200,
  );
});
