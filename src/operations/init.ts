import { closeSync, lstatSync, mkdirSync, openSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";

import { openVerified, transaction } from "../db/open.ts";
import { schema } from "../db/schema.ts";
import { seedRestaurant } from "../restaurant/seed.ts";
import { resolveConfig, verifyMount } from "./config.ts";
import { provisionCredentials, seedEmployees } from "./provision-staff.ts";

export function initialize(
  config = resolveConfig(),
  env: Record<string, string | undefined> = process.env,
  seed = seedRestaurant,
) {
  const { dbPath, hosted, root } = config;
  verifyMount(dbPath, hosted);
  if (!hosted && dirname(dbPath) === join(root, ".local")) {
    mkdirSync(dirname(dbPath), { recursive: true, mode: 0o700 });
  }
  if (lstatSync(dbPath, { throwIfNoEntry: false }))
    throw new Error("The SQLite target already exists. Use an unused filename for new setup.");
  const credentials = provisionCredentials(root, hosted, env);
  closeSync(openSync(dbPath, "wx", 0o600));
  const db = new DatabaseSync(dbPath);
  try {
    db.exec("PRAGMA journal_mode = DELETE; PRAGMA synchronous = FULL;");
    transaction(db, "write", () => {
      db.exec(schema);
      seed(db);
      seedEmployees(db, credentials);
    });
  } finally {
    db.close();
  }
  return { credentialsFile: credentials.file };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const config = resolveConfig();
    const args = process.argv.slice(2);
    if (args.length === 1 && args[0] === "--new") {
      const result = initialize(config);
      console.log(`Setup complete. SQLite: ${realpathSync(config.dbPath)}`);
      if (result.credentialsFile) {
        console.log("Local sign-ins: .local/staff-accounts.txt (owner only)");
        console.log("Read employee sign-ins privately with: cat .local/staff-accounts.txt");
      }
    } else if (args.length === 0) {
      openVerified(config).close();
      console.log(`Setup is already complete. SQLite: ${realpathSync(config.dbPath)}`);
    } else {
      throw new Error(
        "Use db:init for existing data or db:init -- --new for a previously unused file.",
      );
    }
  } catch (error) {
    console.error(
      `Setup could not be confirmed. ${(error as Error).message} Run npm run db:status and check the original data location.`,
    );
    process.exitCode = 1;
  }
}
