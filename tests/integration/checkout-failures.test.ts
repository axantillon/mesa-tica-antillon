import "../support/clock.ts";
import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { once } from "node:events";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

import { GET } from "../../src/app/api/checkout/outcome/route.ts";
import { POST } from "../../src/app/api/checkout/route.ts";
import { openVerified } from "../../src/db/open.ts";
import { decideCheckout } from "../../src/ordering/checkout-decision.ts";
import { readDecision } from "../../src/ordering/read-decision.ts";
import { readMenu } from "../../src/restaurant/menu.ts";
import {
  checkRequest,
  closedTime,
  digestOf,
  installRouteEnvironment,
  lateTime,
  lunch,
  makeShift,
  newSecret,
  submitRequest,
} from "../support/shift.ts";

async function concurrentWorker() {
  const child = fork("tests/support/concurrent-checkout.ts", {
    stdio: ["ignore", "ignore", "ignore", "ipc"],
  });
  const [ready] = await once(child, "message");
  assert.equal(ready, "ready");
  return child;
}

test("an in-flight acceptance holds duplicate checkout and sellout through close", async (t) => {
  const shift = makeShift();
  t.after(shift.dispose);
  installRouteEnvironment(shift);
  const children = await Promise.all([concurrentWorker(), concurrentWorker(), concurrentWorker()]);
  t.after(() => children.forEach((child) => child.kill()));
  const [writer, duplicate, sellout] = children;
  const key = newSecret();
  shift.setClock(lateTime);
  const release = join(shift.root, "release");
  const written = once(writer, "message");
  writer.send({ key, hold: release });
  const [held] = await written;
  assert.equal(held, "before-commit");
  const waits = [once(duplicate, "message"), once(sellout, "message")];
  duplicate.send({ key, signalWait: true });
  sellout.send({ sellout: true, signalWait: true });
  assert.deepEqual(
    (await Promise.all(waits)).map(([reply]) => reply),
    ["waiting", "waiting"],
  );
  assert.deepEqual(
    Object.values(shift.snapshot()).map((rows) => rows.length),
    [0, 0, 0, 0],
  );
  const results = children.map((child) => once(child, "message"));
  shift.setClock(closedTime);
  writeFileSync(release, "");
  assert.deepEqual(
    (await Promise.all(results)).map(([reply]) => reply),
    [{ outcome: "accepted" }, { outcome: "accepted" }, { outcome: "sold-out" }],
  );
  assert.deepEqual(
    Object.values(shift.snapshot()).map((rows) => rows.length),
    [1, 2, 1, 1],
  );
  assert.equal(shift.snapshot().orders[0].submitted_at, lateTime);
  assert.equal(
    shift.inspect(
      (db) => db.prepare("SELECT available FROM dishes WHERE id='chicken-casado'").get()?.available,
    ),
    0,
  );
});

test("writer order and server-local close decide once even with a second process waiting", async (t) => {
  for (const winner of ["checkout", "sellout", "closing"]) {
    const shift = makeShift();
    t.after(shift.dispose);
    installRouteEnvironment(shift);
    const child = await concurrentWorker();
    t.after(() => {
      child.kill();
    });
    shift.setClock(lateTime);
    const key = newSecret();
    if (winner === "checkout") decideCheckout(digestOf(key), lunch, shift.config);
    const db = openVerified(shift.config, false);
    db.exec("BEGIN IMMEDIATE");
    if (winner !== "closing") db.exec("UPDATE dishes SET available=0 WHERE id='chicken-casado'");
    const replied = once(child, "message");
    child.send({ key });
    await new Promise((resolve) => setTimeout(resolve, 100));
    if (winner === "closing") shift.setClock(closedTime);
    db.exec("COMMIT");
    db.close();
    const [reply] = await replied;
    assert.deepEqual(reply, { outcome: winner === "checkout" ? "accepted" : "rejected" });
    assert.equal(shift.snapshot().checkout_decisions.length, 1);
    assert.equal(shift.snapshot().orders.length, winner === "checkout" ? 1 : 0);
    assert.equal(shift.snapshot().order_events.length, winner === "checkout" ? 1 : 0);
    child.kill();
  }
});

test("rollback, lock deadline, ambiguous commit and reattachment preserve the authoritative outcome", async (t) => {
  const shift = makeShift();
  t.after(shift.dispose);
  installRouteEnvironment(shift);
  const secret = newSecret();
  const key = digestOf(secret);
  shift.run(
    "CREATE TRIGGER fail_line BEFORE INSERT ON order_lines BEGIN SELECT RAISE(ABORT, 'controlled test rollback'); END",
  );
  assert.equal((await POST(submitRequest(secret))).status, 503);
  assert.deepEqual(
    Object.values(shift.snapshot()).map((rows) => rows.length),
    [0, 0, 0, 0],
  );
  assert.deepEqual(await GET(checkRequest(secret)).json(), { outcome: "unknown" });
  shift.run("DROP TRIGGER fail_line");
  const db = openVerified(shift.config, false);
  db.exec("BEGIN IMMEDIATE");
  const start = performance.now();
  assert.equal((await POST(submitRequest(secret))).status, 503);
  assert.ok(performance.now() - start < 2000);
  db.exec("ROLLBACK");
  db.close();
  const exec = DatabaseSync.prototype.exec;
  let loseCommitReply = true;
  DatabaseSync.prototype.exec = function (sql: string) {
    exec.call(this, sql);
    if (sql === "COMMIT" && loseCommitReply) {
      loseCommitReply = false;
      throw new Error("Commit reply suppressed after success");
    }
  };
  try {
    const result = decideCheckout(key, lunch, shift.config);
    assert.equal(result.outcome, "accepted");
    assert.deepEqual(readDecision(key, shift.config), result);
  } finally {
    DatabaseSync.prototype.exec = exec;
  }
  assert.deepEqual(
    Object.values(shift.snapshot()).map((rows) => rows.length),
    [1, 2, 1, 1],
  );
  shift.detach();
  assert.equal(GET(checkRequest(secret)).status, 503);
  assert.equal((await POST(submitRequest(secret))).status, 503);
  assert.equal(existsSync(shift.path), false);
  shift.reattach();
  assert.equal((await GET(checkRequest(secret)).json()).outcome, "accepted");
  assert.equal(shift.snapshot().orders.length, 1);

  const secondSecret = newSecret();
  let detachOnCommit = true;
  DatabaseSync.prototype.exec = function (sql: string) {
    exec.call(this, sql);
    if (sql === "COMMIT" && detachOnCommit) {
      detachOnCommit = false;
      shift.detach();
      throw new Error("Commit reply and fresh access interrupted");
    }
  };
  try {
    assert.equal((await POST(submitRequest(secondSecret))).status, 503);
    assert.equal(GET(checkRequest(secondSecret)).status, 503);
    assert.equal(existsSync(shift.path), false);
  } finally {
    DatabaseSync.prototype.exec = exec;
    shift.reattach();
  }
  assert.equal((await GET(checkRequest(secondSecret)).json()).outcome, "accepted");
  assert.deepEqual(
    Object.values(shift.snapshot()).map((rows) => rows.length),
    [2, 4, 2, 2],
  );
});

test("Q-SUBMISSION samples 100 attempts over four concurrent processes", async (t) => {
  const shift = makeShift();
  t.after(shift.dispose);
  installRouteEnvironment(shift);
  const children = await Promise.all(Array.from({ length: 4 }, () => concurrentWorker()));
  t.after(() => children.forEach((child) => child.kill()));
  const all = await Promise.all(
    children.map(async (child, index) => {
      const received = once(child, "message");
      child.send({ sampleOffset: index * 25 });
      const [message] = await received;
      assert.ok(message.cases);
      return message.cases as { key: string; type: number; outcome: string }[];
    }),
  );
  const cases = all.flat();
  assert.equal(cases.length, 100);
  const snapshot = shift.snapshot();
  assert.equal(snapshot.checkout_decisions.length, 100);
  assert.equal(snapshot.orders.length, 75);
  assert.equal(snapshot.order_events.length, 75);
  assert.equal(snapshot.order_lines.length, 150);
  assert.equal(new Set(snapshot.orders.map((order) => order.tracking_token)).size, 75);
  for (const item of cases) {
    const decisions = snapshot.checkout_decisions.filter(
      (decision) => decision.digest === item.key,
    );
    assert.equal(decisions.length, 1);
    const row = decisions[0];
    assert.equal(item.outcome, item.type === 3 ? "rejected" : "accepted");
    assert.equal(
      snapshot.orders.filter((order) => order.id === row.order_id).length,
      item.type === 3 ? 0 : 1,
    );
  }
});

test("the availability setter and an otherwise identical checkout respect both commit orders", async (t) => {
  for (const first of ["checkout", "sellout"] as const) {
    const shift = makeShift();
    t.after(shift.dispose);
    installRouteEnvironment(shift);
    const [checkout, setter] = await Promise.all([concurrentWorker(), concurrentWorker()]);
    t.after(() => {
      checkout.kill();
      setter.kill();
    });
    const key = newSecret();
    const release = join(shift.root, "release-availability");
    const winner = first === "checkout" ? checkout : setter;
    const waiting = first === "checkout" ? setter : checkout;
    const held = once(winner, "message");
    winner.send({ key, sellout: winner === setter, hold: release });
    assert.equal((await held)[0], "before-commit");
    const blocked = once(waiting, "message");
    waiting.send({ key, sellout: waiting === setter, signalWait: true });
    assert.equal((await blocked)[0], "waiting");
    const results = [once(checkout, "message"), once(setter, "message")];
    writeFileSync(release, "");
    assert.deepEqual(
      (await Promise.all(results)).map(([result]) => result),
      [{ outcome: first === "checkout" ? "accepted" : "rejected" }, { outcome: "sold-out" }],
    );
    const stored = readDecision(digestOf(key), shift.config);
    const { orders, checkout_decisions: decisions } = shift.snapshot();
    assert.equal(decisions.length, 1);
    if (first === "checkout") {
      assert.equal(stored.outcome, "accepted");
      assert.equal(stored.summary.totalCRC, lunch.totalCRC);
      assert.equal(orders.length, 1);
    } else {
      assert.equal(stored.outcome, "rejected");
      assert.deepEqual(
        stored.correction.issues.map(({ dishId, reasons }) => [dishId, reasons]),
        [["chicken-casado", ["sold-out"]]],
      );
      assert.equal(orders.length, 0);
    }
    assert.equal(
      shift.inspect(
        (db) =>
          readMenu(db, new Date()).dishes.find(({ id }) => id === "chicken-casado")?.available,
      ),
      0,
    );
  }
});
