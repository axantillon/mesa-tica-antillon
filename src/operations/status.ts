import { realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

import { readVerified } from "../db/open.ts";
import { schemaVersion } from "../db/schema.ts";
import { readMenu } from "../restaurant/menu.ts";
import { resolveConfig } from "./config.ts";

export function describeDatabase(config = resolveConfig()) {
  const menu = readVerified((db) => readMenu(db, new Date()), config);
  const { service } = menu;
  const hours = service.today.join(", ") || "No scheduled service today";
  const next = service.nextOpening ? `. Next opening: ${service.nextOpening}` : "";
  return `SQLite: ${realpathSync(config.dbPath)}. Schema ${schemaVersion} compatible. ${service.localTime}. ${service.open ? "Ordering open" : "Ordering closed"}. ${hours}${next}.`;
}

export function storageDiagnostic(error: unknown, path: string) {
  const detail = error instanceof Error ? error.message : "";
  if (/locked|busy/i.test(detail))
    return `SQLite at ${path} is temporarily busy. Retry the status check.`;
  if (/^(Set MESA_PUBLIC_ORIGIN|Check MESA_HOST)/.test(detail)) return detail;
  if (/^(SQLite|Required restaurant|The \/data|The resolved|Set MESA_DB_PATH)/.test(detail))
    return `SQLite at ${path}: ${detail}`;
  return `SQLite at ${path} is unreadable or incompatible. Check MESA_DB_PATH, its permissions and the original storage.`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let path = "the configured data path";
  try {
    const config = resolveConfig();
    path = config.dbPath;
    console.log(describeDatabase(config));
  } catch (error) {
    console.error(storageDiagnostic(error, path));
    process.exitCode = 1;
  }
}
