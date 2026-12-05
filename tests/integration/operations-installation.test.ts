import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

import { openExistingFile, openVerified, readVerified } from "../../src/db/open.ts";
import { resolveConfig } from "../../src/operations/config.ts";
import { initialize } from "../../src/operations/init.ts";
import { verifyStaffPassword } from "../../src/operations/provision-staff.ts";
import { describeDatabase } from "../../src/operations/status.ts";
import { readMenu } from "../../src/restaurant/menu.ts";
import { openingTime, tempRoot } from "../support/shift.ts";

test("explicit initialization seeds usable sign-ins, preserves repeat data and supports an empty menu and schedule", (t) => {
  const root = tempRoot();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const config = resolveConfig({}, {}, root);
  const first = initialize(config, {});
  assert.ok(first.credentialsFile);
  const credentials = readFileSync(first.credentialsFile, "utf8");
  assert.equal(statSync(first.credentialsFile).mode & 0o777, 0o600);
  const employees = readVerified(
    (db) => db.prepare("SELECT * FROM employees ORDER BY login").all(),
    config,
  );
  assert.deepEqual(
    employees.map((row) => [row.id, row.enabled]),
    [
      ["elena", 1],
      ["luis", 1],
    ],
  );
  for (const employee of employees) {
    const password = credentials
      .split("\n")
      .find((line) => line.startsWith(`${employee.login}: `))
      ?.split(": ")[1];
    assert.ok(password && verifyStaffPassword(password, String(employee.password_verifier)));
    assert.equal(readFileSync(config.dbPath).includes(password), false);
  }
  assert.notEqual(employees[0].password_verifier, employees[1].password_verifier);
  const menu = readVerified((db) => readMenu(db, new Date(openingTime)), config);
  assert.equal(menu.dishes.length, 9);
  assert.equal(menu.dishes.find((dish) => dish.id === "fish-casado")?.available, 0);
  const before = readFileSync(config.dbPath);
  const repeated = spawnSync(process.execPath, ["src/operations/init.ts"], {
    env: { ...process.env, MESA_DB_PATH: config.dbPath },
    encoding: "utf8",
  });
  assert.match(repeated.stdout, /already complete/);
  assert.deepEqual(readFileSync(config.dbPath), before);
  assert.throws(() => initialize(config, {}), /already exists/);
  const alternate = { ...config, dbPath: join(root, "alternate.sqlite") };
  assert.equal(initialize(alternate, {}).credentialsFile, first.credentialsFile);
  assert.equal(readFileSync(first.credentialsFile, "utf8"), credentials);
  assert.match(describeDatabase(config), /Schema 1 compatible/);
  const db = openVerified(config, false);
  assert.equal(db.prepare("SELECT count(*) AS n FROM orders").get()?.n, 0);
  assert.equal(db.prepare("PRAGMA foreign_keys").get()?.foreign_keys, 1);
  assert.equal(db.prepare("PRAGMA synchronous").get()?.synchronous, 2);
  db.exec("DELETE FROM dishes; DELETE FROM weekly_hours");
  db.close();
  const empty = readVerified((file) => readMenu(file, new Date(openingTime)), config);
  assert.equal(empty.dishes.length, 0);
  assert.equal(empty.service.nextOpening, null);
});

test("unusable storage stays untouched and interrupted setup cannot be mistaken for success", (t) => {
  const root = tempRoot();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const config = resolveConfig({}, {}, root);
  assert.throws(() => openExistingFile(config.dbPath, false));
  assert.equal(existsSync(config.dbPath), false);
  mkdirSync(join(root, ".local"));
  assert.throws(() => openExistingFile(config.dbPath, false));
  assert.equal(existsSync(config.dbPath), false);
  assert.throws(() => initialize(config, { MESA_LUIS_PASSWORD: "only-one" }), /distinct/);
  assert.throws(
    () => initialize(config, { MESA_LUIS_PASSWORD: "same", MESA_ELENA_PASSWORD: "same" }),
    /distinct/,
  );
  assert.throws(
    () =>
      initialize(config, {}, () => {
        throw new Error("interruption");
      }),
    /interruption/,
  );
  assert.throws(() => describeDatabase(config), /uninitialized/);
  assert.throws(() => initialize(config, {}), /already exists/);
  const empty = { ...config, dbPath: join(root, "empty.sqlite") };
  writeFileSync(empty.dbPath, "");
  assert.throws(() => openVerified(empty, false), /empty/);
  assert.equal(statSync(empty.dbPath).size, 0);
  const incompatible = { ...config, dbPath: join(root, "unsupported.sqlite") };
  const db = new DatabaseSync(incompatible.dbPath);
  db.exec("PRAGMA user_version = 99");
  db.close();
  const before = readFileSync(incompatible.dbPath);
  assert.throws(() => describeDatabase(incompatible), /incompatible/);
  assert.deepEqual(readFileSync(incompatible.dbPath), before);
});
