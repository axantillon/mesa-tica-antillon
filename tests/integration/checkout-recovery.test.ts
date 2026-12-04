import "../support/clock.ts";
import assert from "node:assert/strict";
import test from "node:test";

import { decideCheckout } from "../../src/ordering/checkout-decision.ts";
import { readDecision } from "../../src/ordering/read-decision.ts";
import {
  closedTime,
  digestOf,
  installRouteEnvironment,
  lateTime,
  lunch,
  makeShift,
  newSecret,
} from "../support/shift.ts";

for (const accepted of [true, false]) {
  for (const checkFirst of [true, false]) {
    test(`recorded ${accepted ? "acceptance" : "rejection"} survives reopening; ${checkFirst ? "check" : "retry"} first`, (t) => {
      const shift = makeShift();
      t.after(shift.dispose);
      installRouteEnvironment(shift);
      shift.setClock(lateTime);
      if (!accepted) shift.setAvailable("chicken-casado", false);
      const key = digestOf(newSecret());
      const result = decideCheckout(key, lunch, shift.config);
      assert.equal(result.outcome, accepted ? "accepted" : "rejected");
      if (result.outcome === "accepted") shift.setStatus(result.summary.pickupNumber, "Preparing");
      shift.setClock(closedTime);
      shift.setAvailable("chicken-casado", true);
      shift.setPrice("chicken-casado", 4800);
      const before = shift.snapshot();
      const check = () => readDecision(key, shift.config);
      const retry = () => decideCheckout(key, lunch, shift.config);
      const recorded = checkFirst ? check() : retry();
      assert.deepEqual(recorded, checkFirst ? retry() : check());
      if (result.outcome === "accepted" && recorded.outcome === "accepted") {
        assert.equal(recorded.trackingUrl, result.trackingUrl);
        assert.equal(recorded.summary.pickupNumber, result.summary.pickupNumber);
        assert.equal(recorded.summary.status, "Preparing");
        assert.deepEqual(recorded.summary.lines, result.summary.lines);
      } else assert.deepEqual(recorded, result);
      assert.deepEqual(readDecision(digestOf(newSecret()), shift.config), { outcome: "unknown" });
      assert.deepEqual(
        decideCheckout(key, { ...lunch, rows: [...lunch.rows].reverse() }, shift.config),
        { ...recorded, mismatch: true },
      );
      assert.deepEqual(shift.snapshot(), before);
    });
  }
}
