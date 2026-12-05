import assert from "node:assert/strict";
import { writeFileSync, rmSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

import "../support/clock.ts";
import { statuses } from "../../src/staff/types.ts";
import { installRouteEnvironment, lunch, makeShift } from "../support/shift.ts";
import {
  changeFields,
  currentTicket,
  fixture,
  login,
  readTicket,
  ticketState,
  writeTicket,
} from "../support/staff-route.ts";

test("detail retains accepted snapshots and actor history, and failures never resemble empty data", async (t) => {
  const shift = makeShift();
  t.after(shift.dispose);
  installRouteEnvironment(shift);
  const elena = await login(shift, "elena");
  const fixtures = statuses.map((status, index) => ({
    status,
    id: fixture(shift, status, `2026-12-0${index + 1}T18:00:00.000Z`),
  }));
  const before = await Promise.all(
    fixtures.map(async ({ id, status }, index) => {
      const ticket = await currentTicket(id, elena.cookie);
      assert.equal(ticket.status, status);
      assert.equal(ticket.submittedAt, `2026-12-0${index + 1}T18:00:00.000Z`);
      assert.equal(ticket.totalCRC, lunch.totalCRC);
      assert.deepEqual(
        ticket.lines,
        lunch.rows.map(({ name, quantity, unitCRC, subtotalCRC }) => ({
          name,
          quantity,
          unitCRC,
          subtotalCRC,
        })),
      );
      assert.deepEqual(ticket.history[0], {
        revision: 0,
        previousStatus: null,
        status: "Received",
        occurredAt: ticket.submittedAt,
        source: "checkout",
        employeeName: null,
      });
      assert.equal(ticket.history.length, ticket.revision + 1);
      return ticket;
    }),
  );
  assert.equal((await readTicket("ticket-999", elena.cookie)).status, 404);
  shift.run(
    "UPDATE dishes SET name='Different name', unit_crc=3000, available=0 WHERE id='chicken-casado'",
  );
  shift.run(
    "DELETE FROM dishes WHERE id='iced-tea'; UPDATE employees SET enabled=0 WHERE id='luis'",
  );
  assert.deepEqual(
    await Promise.all(fixtures.map(({ id }) => currentTicket(id, elena.cookie))),
    before,
  );
  assert.equal(before[1].history[1].employeeName, "Luis");

  const id = fixtures[1].id;
  const state = ticketState(shift, id);
  for (const scenario of ["missing", "empty", "incompatible"]) {
    shift.detach();
    try {
      if (scenario === "empty") writeFileSync(shift.path, "");
      if (scenario === "incompatible") {
        const file = new DatabaseSync(shift.path);
        file.exec("PRAGMA user_version = 99; CREATE TABLE unfamiliar (id INT)");
        file.close();
      }
      assert.equal((await readTicket(id, elena.cookie)).status, 503);
    } finally {
      rmSync(shift.path, { force: true });
      shift.reattach();
    }
    assert.deepEqual(await currentTicket(id, elena.cookie), before[1]);
    assert.deepEqual(ticketState(shift, id), state);
  }

  const writer = new DatabaseSync(shift.path, { timeout: 1000 });
  try {
    writer.exec("BEGIN IMMEDIATE");
    writer
      .prepare("UPDATE orders SET status='Ready', revision=2 WHERE id=?")
      .run(Number(id.slice(7)));
    assert.deepEqual(await currentTicket(id, elena.cookie), before[1]);
    writer.exec("ROLLBACK");
  } finally {
    writer.close();
  }
  assert.equal((await writeTicket(id, elena.cookie, changeFields(elena, 1, "Ready"))).status, 200);
  const after = await currentTicket(id, elena.cookie);
  assert.equal(after.history.length, 3);
  assert.equal(after.history[2].employeeName, "Elena");
  assert.equal(after.status, "Ready");
});
