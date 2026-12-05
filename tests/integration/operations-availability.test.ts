import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

import { openVerified } from "../../src/db/open.ts";
import { makeShift } from "../support/shift.ts";

const command = "src/operations/set-availability.ts";
const flags = (shift: ReturnType<typeof makeShift>) =>
  shift.inspect((db) => db.prepare("SELECT id, available FROM dishes ORDER BY id").all());

test("setting a flag confirms the named state, even when the first reply was lost", (t) => {
  const shift = makeShift();
  t.after(shift.dispose);
  const run = (dish: string, state: string, discardReply = false) =>
    spawnSync(process.execPath, [command, dish, state], {
      env: { ...process.env, MESA_DB_PATH: shift.path },
      encoding: "utf8",
      stdio: discardReply ? "ignore" : "pipe",
    });
  const orders = shift.snapshot();
  for (const [state, available, label] of [
    ["sold-out", 0, "sold out"],
    ["available", 1, "available"],
  ] as const) {
    const expected = flags(shift).map((row) =>
      row.id === "chicken-casado" ? { ...row, available } : { ...row },
    );
    assert.equal(run("chicken-casado", state, true).status, 0);
    assert.deepEqual(
      flags(shift).map((row) => ({ ...row })),
      expected,
    );
    // A same-state invocation should skip the write, even when UPDATE would fail.
    shift.run(
      "CREATE TRIGGER require_no_change BEFORE UPDATE ON dishes BEGIN SELECT RAISE(ABORT, 'unexpected write'); END;",
    );
    const repeated = run("chicken-casado", state);
    assert.equal(repeated.status, 0);
    assert.equal(repeated.stdout.trim(), `Chicken casado — ${label}`);
    shift.run("DROP TRIGGER require_no_change");
    assert.deepEqual(
      flags(shift).map((row) => ({ ...row })),
      expected,
    );
    assert.deepEqual(shift.snapshot(), orders);
  }

  const before = flags(shift);
  for (const [dish, state, guidance] of [
    ["unknown", "available", /Use a dish ID/],
    ["chicken-casado", "toggle", /Use sold-out or available/],
  ] as const) {
    const result = run(dish, state);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, guidance);
  }

  const lock = openVerified(shift.config, false);
  lock.exec("BEGIN IMMEDIATE");
  try {
    const failed = run("chicken-casado", "sold-out");
    assert.equal(failed.status, 1);
    assert.equal(failed.stdout, "");
    assert.match(failed.stderr, /could not be confirmed.*Retry the same setting/i);
  } finally {
    lock.close();
  }
  assert.deepEqual(flags(shift), before);
  assert.deepEqual(shift.snapshot(), orders);
});
