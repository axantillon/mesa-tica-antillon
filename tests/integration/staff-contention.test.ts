import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { Worker } from "node:worker_threads";

import "../support/clock.ts";
import { installRouteEnvironment, makeShift, openTime } from "../support/shift.ts";
import {
  changeFields,
  currentTicket,
  fixture,
  login,
  ticketState,
  writeTicket,
} from "../support/staff-route.ts";

const samples = [
  { source: "Preparing", revision: 1, targets: ["Ready", "Ready"], count: 34 },
  { source: "Preparing", revision: 1, targets: ["Ready", "Cancelled"], count: 33 },
  { source: "Ready", revision: 2, targets: ["Collected", "Cancelled"], count: 33 },
] as const;

test("100 simultaneous pairs, one durable attributed winner each", async (t) => {
  const shift = makeShift();
  t.after(shift.dispose);
  installRouteEnvironment(shift);
  const staff = [await login(shift, "luis"), await login(shift, "elena")];
  const workers = staff.map(
    () => new Worker(new URL("../support/staff-writer.ts", import.meta.url)),
  );
  t.after(() => Promise.all(workers.map((worker) => worker.terminate())));
  for (const { source, revision, targets, count } of samples) {
    for (let pair = 0; pair < count; pair++) {
      const id = fixture(shift, source);
      const signal = new SharedArrayBuffer(4);
      const barrier = new Int32Array(signal);
      const bodies = staff.map((auth, index) => changeFields(auth, revision, targets[index]));
      const ready = workers.map(async (worker, index) => {
        const message = once(worker, "message");
        worker.postMessage({ id, signal, cookie: staff[index].cookie, body: bodies[index] });
        assert.deepEqual(await message, ["ready"]);
      });
      await Promise.all(ready);
      const replies = workers.map((worker) => once(worker, "message"));
      Atomics.store(barrier, 0, 1);
      Atomics.notify(barrier, 0);
      const concurrent = await currentTicket(id, staff[0].cookie);
      assert.equal(concurrent.history.length, concurrent.revision + 1);
      assert.equal(concurrent.history.at(-1)?.status, concurrent.status);
      const results = (await Promise.all(replies)).map(([result]) => result);
      assert.deepEqual(results.map(({ status }) => status).sort(), [200, 409]);
      const won = results.findIndex(({ status }) => status === 200);
      const lost = 1 - won;
      const winner = results[won].body;
      const conflict = results[lost].body;
      assert.equal(conflict.attemptedTarget, targets[lost]);
      assert.equal(conflict.pickupNumber, winner.pickupNumber);
      assert.deepEqual(conflict.detail.history, winner.history);
      assert.equal(conflict.detail.revision, revision + 1);
      assert.equal(winner.status, targets[won]);
      assert.equal(winner.history.at(-1).employeeName, staff[won].employeeName);
      const committed = ticketState(shift, id);
      assert.equal(committed.order?.revision, revision + 1);
      assert.equal(committed.order?.status, targets[won]);
      assert.equal(committed.history.length, revision + 2);
      assert.equal(committed.history.at(-1)?.employee_id, staff[won].employeeId);
      assert.equal(committed.history.at(-1)?.occurred_at, openTime);
      assert.equal(committed.history.at(-1)?.reason, bodies[won].reason ?? null);
      assert.equal((await writeTicket(id, staff[lost].cookie, bodies[lost])).status, 409);
      assert.deepEqual(ticketState(shift, id), committed);
    }
  }
});
