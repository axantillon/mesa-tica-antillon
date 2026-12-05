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
  const repeat = (path: string) =>
    spawnSync(process.execPath, ["src/operations/init.ts"], {
      env: { ...process.env, MESA_DB_PATH: path },
      encoding: "utf8",
    });
  const missingPath = join(root, "missing.sqlite");
  assert.match(repeat(missingPath).stderr, /SQLite file is missing/);
  assert.equal(repeat(missingPath).status, 1);
  assert.equal(existsSync(missingPath), false);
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
  assert.equal(repeat(empty.dbPath).status, 1);
  assert.equal(statSync(empty.dbPath).size, 0);
  const incompatible = { ...config, dbPath: join(root, "unsupported.sqlite") };
  const db = new DatabaseSync(incompatible.dbPath);
  db.exec("PRAGMA user_version = 99");
  db.close();
  const before = readFileSync(incompatible.dbPath);
  assert.throws(() => describeDatabase(incompatible), /incompatible/);
  assert.equal(repeat(incompatible.dbPath).status, 1);
  assert.deepEqual(readFileSync(incompatible.dbPath), before);
});

test("a lost setup reply leaves an initialized installation and its original credentials", (t) => {
  const root = tempRoot();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const env = { ...process.env };
  delete env.MESA_LUIS_PASSWORD;
  delete env.MESA_ELENA_PASSWORD;
  delete env.MESA_DB_PATH;
  const run = (script: string, args: string[] = [], discardReply = false) =>
    spawnSync(process.execPath, [join(process.cwd(), "src/operations", script), ...args], {
      cwd: root,
      env,
      encoding: "utf8",
      stdio: discardReply ? "ignore" : "pipe",
    });
  assert.equal(run("init.ts", ["--new"], true).status, 0);
  const config = resolveConfig({}, {}, root);
  const credentials = readFileSync(join(root, ".local", "staff-accounts.txt"), "utf8");
  const installation = readFileSync(config.dbPath);
  const status = run("status.ts");
  assert.equal(status.status, 0);
  assert.match(status.stdout, /Schema 1 compatible/);
  assert.equal(run("init.ts").status, 0);
  assert.equal(run("init.ts", ["--new"]).status, 1);
  assert.deepEqual(readFileSync(config.dbPath), installation);
  assert.equal(readFileSync(join(root, ".local", "staff-accounts.txt"), "utf8"), credentials);
  const db = openVerified(config);
  try {
    assert.equal(db.prepare("PRAGMA journal_mode").get()?.journal_mode, "delete");
    for (const table of [
      "checkout_decisions",
      "orders",
      "order_lines",
      "order_events",
      "staff_sessions",
    ]) {
      assert.equal(db.prepare(`SELECT count(*) AS n FROM ${table}`).get()?.n, 0);
    }
  } finally {
    db.close();
  }
});

test("runtime configuration resolves local overrides and rejects unsafe hosted origins and storage", () => {
  const config = resolveConfig(
    { MESA_HOST: "127.0.0.1", PORT: "3100" },
    { host: "localhost", port: "3101" },
  );
  assert.equal(config.origin, "http://localhost:3101");
  assert.equal(config.secureCookies, false);
  assert.equal(config.host, "localhost");
  assert.equal(config.port, 3101);
  assert.throws(() => resolveConfig({ MESA_PUBLIC_ORIGIN: "invalid" }), /Set MESA_PUBLIC_ORIGIN/);
  assert.throws(() => resolveConfig({ MESA_PUBLIC_ORIGIN: "http://example.invalid" }), /loopback/);
  assert.throws(() => resolveConfig({ MESA_DB_PATH: "relative.sqlite" }), /absolute SQLite path/);
  assert.throws(
    () =>
      resolveConfig({
        RAILWAY_ENVIRONMENT_ID: "review",
        MESA_PUBLIC_ORIGIN: "http://localhost:3101",
      }),
    /HTTPS origin/,
  );
  const hosted = resolveConfig({
    RAILWAY_ENVIRONMENT_ID: "review",
    MESA_HOST: "0.0.0.0",
    MESA_PUBLIC_ORIGIN: "https://review.example.invalid",
    MESA_DB_PATH: "/tmp/outside.sqlite",
  });
  assert.equal(hosted.secureCookies, true);
  assert.throws(() => initialize(hosted, {}), /inside the attached \/data volume/);
  assert.throws(() => openVerified(hosted), /inside the attached \/data volume/);
});
