import { spawn } from "node:child_process";
import { parseArgs } from "node:util";

import { resolveConfig } from "./config.ts";
import { describeDatabase, storageDiagnostic } from "./status.ts";

const [mode, ...args] = process.argv.slice(2);
if (mode !== "start" && mode !== "dev") throw new Error("Use npm start or npm run dev.");
const { values, tokens } = parseArgs({
  args,
  strict: false,
  allowPositionals: true,
  tokens: true,
  options: {
    hostname: { type: "string", short: "H" },
    port: { type: "string", short: "p" },
  },
});
const config = resolveConfig(process.env, {
  host: typeof values.hostname === "string" ? values.hostname : undefined,
  port: typeof values.port === "string" ? values.port : undefined,
});
try {
  console.log(describeDatabase(config));
} catch (error) {
  console.error(storageDiagnostic(error, config.dbPath));
}
const listenerOptions = new Set<number>();
for (const token of tokens) {
  if (token.kind === "option" && ["hostname", "port"].includes(token.name)) {
    listenerOptions.add(token.index);
    if (!token.inlineValue) listenerOptions.add(token.index + 1);
  }
}
const child = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    mode,
    "--hostname",
    config.host,
    "--port",
    String(config.port),
    ...args.filter((_, index) => !listenerOptions.has(index)),
  ],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      MESA_HOST: config.host,
      PORT: String(config.port),
      MESA_PUBLIC_ORIGIN: config.origin,
      MESA_DB_PATH: config.dbPath,
    },
  },
);
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => child.kill(signal));
child.on("exit", (code) => {
  process.exitCode = code ?? 0;
});
