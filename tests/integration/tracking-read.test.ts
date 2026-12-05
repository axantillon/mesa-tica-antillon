import assert from "node:assert/strict";
import { once } from "node:events";
import { existsSync, statSync, writeFileSync, rmSync } from "node:fs";
import { test } from "node:test";
import { Worker } from "node:worker_threads";

import "../support/clock.ts";
import { GET } from "../../src/app/api/tracking/route.ts";
import { readTrackedOrder } from "../../src/tracking/read-order.ts";
import { closedTime, installRouteEnvironment, makeShift, trackingPair } from "../support/shift.ts";
import { changeFields, login } from "../support/staff-route.ts";

test("reads preserve both accepted meals after menu edits and restore the original data", async (t) => {
  const shift = makeShift();
  t.after(shift.dispose);
  installRouteEnvironment(shift);
  const { a, b } = trackingPair(shift);
  const read = (token: string) =>
    GET(
      new Request(shift.config.origin + "/api/tracking", {
        headers: { Authorization: "Bearer " + token },
      }),
    );
  const before = shift.snapshot();
  const initial = await Promise.all([read(a.token).json(), read(b.token).json()]);
  shift.setPrice("chicken-casado", 5500);
  shift.run(
    "UPDATE dishes SET name = 'New name' WHERE id = 'chicken-casado'; DELETE FROM dishes WHERE id = 'iced-tea'",
  );
  shift.setClock(closedTime);
  for (const [index, { token, lines, totalCRC }] of [a, b].entries()) {
    const result = read(token);
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), {
      ...initial[index],
      lines,
      totalCRC,
      checkedAt: closedTime,
    });
  }
  assert.equal(read(a.pickupNumber).status, 401);
  assert.equal(JSON.stringify(shift.snapshot()) === JSON.stringify(before), true);

  shift.detach();
  assert.equal(read(a.token).status, 503);
  assert.equal(existsSync(shift.path), false);
  writeFileSync(shift.path, "");
  assert.equal(read(a.token).status, 503);
  assert.equal(statSync(shift.path).size, 0);
  rmSync(shift.path);
  shift.reattach();
  assert.equal(read(a.token).status, 200);
  shift.run("DROP TRIGGER order_lines_no_delete; DELETE FROM order_lines WHERE order_id = " + a.id);
  assert.equal(read(a.token).status, 503);
  assert.equal(read(b.token).status, 200);
});

test("a concurrent staff cancellation leaves the in-flight Preparing read coherent", async (t) => {
  const shift = makeShift();
  t.after(shift.dispose);
  installRouteEnvironment(shift);
  const { b } = trackingPair(shift);
  shift.setStatus(b.pickupNumber, "Preparing");
  const staff = await login(shift, "luis");
  const reason = "  Kitchen equipment failed.\nNo meal can be prepared.  ";
  const writer = new Worker(new URL("../support/staff-writer.ts", import.meta.url));
  t.after(() => writer.terminate());
  const signal = new SharedArrayBuffer(4);
  const barrier = new Int32Array(signal);
  writer.postMessage({
    id: "ticket-" + b.id,
    cookie: staff.cookie,
    body: changeFields(staff, 1, "Cancelled", reason),
    signal,
    observeWriteLock: true,
  });
  assert.deepEqual(await once(writer, "message"), ["ready"]);
  const committed = once(writer, "message");
  const before = readTrackedOrder(b.token, shift.config, () => {
    Atomics.store(barrier, 0, 1);
    Atomics.notify(barrier, 0);
    // Wait for the writer to acquire its lock, never for its commit.
    assert.notEqual(Atomics.wait(barrier, 0, 1, 2500), "timed-out");
    assert.equal(Atomics.load(barrier, 0), 2);
    return new Date();
  });
  assert.equal(before?.status, "Preparing");
  assert.match(before.guidance, /Wait for Ready/);
  assert.equal("cancellationReason" in before, false);
  const [reply] = await committed;
  assert.equal(reply.status, 200);
  const after = readTrackedOrder(b.token, shift.config);
  assert.equal(after?.status, "Cancelled");
  assert.equal(after.cancellationReason, reason);
  assert.match(after.guidance, /no meal to collect/i);
  assert.deepEqual(after.lines, before.lines);
});
