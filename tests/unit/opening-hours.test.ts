import assert from "node:assert/strict";
import test from "node:test";

import { openingHours } from "../../src/restaurant/opening-hours.ts";
import { closedTime, lateTime, openingTime } from "../support/shift.ts";

test("service includes 10 AM, excludes 9 PM and finds the next local opening by weekday", () => {
  const hours = [
    { weekday: 5, start: 600, end: 1260 },
    { weekday: 1, start: 600, end: 1260 },
  ];
  for (const instant of [openingTime, lateTime, "2026-12-05T02:59:59.999Z"])
    assert.equal(openingHours(hours, new Date(instant)).open, true);
  const closed = openingHours(hours, new Date(closedTime));
  assert.equal(closed.open, false);
  assert.match(closed.nextOpening ?? "", /Monday, December 7, 2026 at 10:00 AM/);
  assert.equal(openingHours([], new Date(openingTime)).nextOpening, null);
});
