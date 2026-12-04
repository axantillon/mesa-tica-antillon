import { realpathSync, statSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";

import { resolveConfig, verifyMount } from "../operations/config.ts";
import { schemaVersion } from "./schema.ts";

export const lockTimeout = 600;

export function openExistingFile(path: string, readOnly: boolean, timeout = lockTimeout) {
  const uri = pathToFileURL(path);
  uri.searchParams.set("mode", readOnly ? "ro" : "rw");
  return new DatabaseSync(uri.href, { readOnly, timeout, enableForeignKeyConstraints: true });
}

export function openVerified(config = resolveConfig(), readOnly = true) {
  verifyMount(config.dbPath, config.hosted);
  let path: string;
  try {
    path = realpathSync(config.dbPath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error("SQLite file is missing. Restore the original data at MESA_DB_PATH.", {
        cause: error,
      });
    }
    throw new Error("SQLite path is unreadable. Check MESA_DB_PATH and file permissions.", {
      cause: error,
    });
  }
  verifyMount(path, config.hosted);
  const file = statSync(path);
  if (!file.isFile() || file.size === 0)
    throw new Error("SQLite data is empty or uninitialized. Check the original data location.");
  const db = openExistingFile(path, readOnly);
  try {
    const version = db.prepare("PRAGMA user_version").get()?.user_version;
    if (!version)
      throw new Error(
        "SQLite data is uninitialized or has an unsupported schema. Check the original data.",
      );
    if (version !== schemaVersion)
      throw new Error(
        "SQLite schema is incompatible. Check the original data and release version.",
      );
    const tables = db
      .prepare("SELECT name FROM sqlite_schema WHERE type = 'table'")
      .all()
      .map((row) => row.name);
    const required = [
      "restaurant",
      "weekly_hours",
      "categories",
      "dishes",
      "employees",
      "staff_sessions",
      "orders",
      "order_lines",
      "order_events",
      "checkout_decisions",
    ];
    if (!required.every((table) => tables.includes(table)))
      throw new Error("SQLite schema is incomplete. Restore the original data.");
    const restaurant = db.prepare("SELECT * FROM restaurant WHERE id = 1").get();
    const fields = [
      "name",
      "pickup_counter",
      "pickup_instructions",
      "customer_note",
      "demo_label",
      "demo_address",
    ];
    if (
      !restaurant ||
      restaurant.currency !== "CRC" ||
      restaurant.zone !== "America/Costa_Rica" ||
      fields.some(
        (field) => typeof restaurant[field] !== "string" || !(restaurant[field] as string).trim(),
      )
    ) {
      throw new Error(
        "Required restaurant settings are missing or incompatible. Restore the original data.",
      );
    }
    if (!readOnly) db.exec("PRAGMA synchronous = FULL");
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

export function transaction<T>(db: DatabaseSync, mode: "read" | "write", operation: () => T): T {
  db.exec(mode === "write" ? "BEGIN IMMEDIATE" : "BEGIN");
  try {
    const result = operation();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}

export function readVerified<T>(read: (db: DatabaseSync) => T, config = resolveConfig()) {
  const db = openVerified(config);
  try {
    return transaction(db, "read", () => read(db));
  } finally {
    db.close();
  }
}
