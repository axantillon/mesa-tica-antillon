import assert from "node:assert/strict";
import test from "node:test";

import { crc, quantityOf, rowSubtotal, sumCRC } from "../../src/ordering/money.ts";

test("whole-colón quantities, line amounts, grouped formatting and overflow", () => {
  assert.equal(quantityOf("2"), 2);
  for (const value of ["0", "-1", "1.5", "two", "1e4", "9007199254740992", ""])
    assert.equal(quantityOf(value), null);
  assert.equal(rowSubtotal(2, 4500), 9000);
  assert.equal(sumCRC([9000, 1000]), 10000);
  assert.equal(crc(10000), "₡10,000");
  assert.throws(() => rowSubtotal(2, Number.MAX_SAFE_INTEGER));
  assert.throws(() => rowSubtotal(1.5, 4500));
  assert.throws(() => sumCRC([Number.MAX_SAFE_INTEGER, 1]));
});
