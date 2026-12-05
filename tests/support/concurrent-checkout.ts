import "./clock.ts";
import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { openVerified, transaction } from "../../src/db/open.ts";
import { decideCheckout } from "../../src/ordering/checkout-decision.ts";
import { readDecision } from "../../src/ordering/read-decision.ts";
import { digestOf, lunch, newSecret } from "./shift.ts";

process.on(
  "message",
  (input: {
    key?: string;
    sampleOffset?: number;
    hold?: string;
    sellout?: boolean;
    signalWait?: boolean;
  }) => {
    const exec = DatabaseSync.prototype.exec;
    if (input.hold || input.signalWait) {
      DatabaseSync.prototype.exec = function (sql: string) {
        if (input.signalWait && sql === "BEGIN IMMEDIATE") process.send?.("waiting");
        if (input.hold && sql === "COMMIT") {
          process.send?.("before-commit");
          const sleeper = new Int32Array(new SharedArrayBuffer(4));
          const until = performance.now() + 3000;
          while (!existsSync(input.hold)) {
            if (performance.now() > until)
              throw new Error("The contention fixture did not release the writer.");
            Atomics.wait(sleeper, 0, 0, 5);
          }
        }
        return exec.call(this, sql);
      };
    }
    try {
      if (input.sellout) {
        const db = openVerified(undefined, false);
        try {
          transaction(db, "write", () =>
            db.prepare("UPDATE dishes SET available=0 WHERE id='chicken-casado'").run(),
          );
        } finally {
          db.close();
        }
        process.send?.({ outcome: "sold-out" });
        return;
      }
      if (input.key) {
        const result = decideCheckout(digestOf(input.key), lunch);
        process.send?.({ outcome: result.outcome });
        return;
      }
      const cases = Array.from({ length: 25 }, (_, index) => {
        const type = ((input.sampleOffset ?? 0) + index) % 4;
        const key = digestOf(newSecret());
        const basket =
          type === 3
            ? { ...lunch, rows: [{ ...lunch.rows[0], name: "Earlier name" }, lunch.rows[1]] }
            : lunch;
        const original = decideCheckout(key, basket);
        let recovered = original;
        if (type === 1 || type === 3) recovered = decideCheckout(key, lunch);
        if (type === 2) recovered = readDecision(key);
        if (
          original.outcome !== recovered.outcome ||
          (original.outcome === "accepted" &&
            recovered.outcome === "accepted" &&
            original.summary.pickupNumber !== recovered.summary.pickupNumber)
        ) {
          throw new Error("The recorded outcome changed");
        }
        return { key, type, outcome: original.outcome };
      });
      process.send?.({ cases });
    } catch {
      process.send?.({ error: "checkout did not establish the expected result" });
    } finally {
      DatabaseSync.prototype.exec = exec;
    }
  },
);
process.send?.("ready");
