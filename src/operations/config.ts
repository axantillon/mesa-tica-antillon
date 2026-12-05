import { readFileSync, realpathSync } from "node:fs";
import { isAbsolute, resolve, sep } from "node:path";

const loopbackHosts = ["127.0.0.1", "localhost", "::1", "[::1]"];
const originGuidance = "Set MESA_PUBLIC_ORIGIN to your HTTPS origin or local loopback HTTP origin.";

export function resolveConfig(
  env: Record<string, string | undefined> = process.env,
  override: { host?: string; port?: string } = {},
  root = process.cwd(),
) {
  const host = override.host ?? env.MESA_HOST ?? "127.0.0.1";
  const port = Number(override.port ?? env.PORT ?? "3000");
  const hosted = Boolean(env.RAILWAY_ENVIRONMENT_ID || env.RAILWAY_PROJECT_ID);
  const rawPath = env.MESA_DB_PATH ?? ".local/mesa.sqlite";
  if (!host || !Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error("Check MESA_HOST and PORT; the port must be between 1 and 65535.");
  }
  const localHost = host === "::1" ? "[::1]" : host;
  const originValue =
    env.MESA_PUBLIC_ORIGIN ??
    (!hosted && loopbackHosts.includes(host) ? `http://${localHost}:${port}` : "");
  let origin: URL;
  try {
    origin = new URL(originValue);
  } catch {
    throw new Error(originGuidance);
  }
  if (
    origin.href !== origin.origin + "/" ||
    origin.username ||
    origin.password ||
    (origin.protocol !== "https:" &&
      (origin.protocol !== "http:" || !loopbackHosts.includes(origin.hostname) || hosted))
  ) {
    throw new Error(originGuidance);
  }
  if (env.MESA_DB_PATH && !isAbsolute(rawPath)) {
    throw new Error("Set MESA_DB_PATH to an absolute SQLite path.");
  }
  return {
    host,
    port,
    root,
    hosted,
    origin: origin.origin,
    secureCookies: origin.protocol === "https:",
    dbPath: resolve(root, rawPath),
  };
}

export function verifyMount(path: string, hosted: boolean) {
  if (!hosted) return;
  const mount = "/data";
  if (!path.startsWith(mount + sep))
    throw new Error("Set MESA_DB_PATH inside the attached /data volume.");
  let mounts: string;
  try {
    mounts = readFileSync("/proc/self/mountinfo", "utf8");
  } catch {
    throw new Error("The /data mount could not be verified. Check the runtime mount table.");
  }
  if (!mounts.split("\n").some((line) => line.split(" ")[4] === mount)) {
    throw new Error("The /data volume is missing. Restore the original mount before continuing.");
  }
  let directory: string;
  try {
    directory = realpathSync(resolve(path, ".."));
  } catch {
    throw new Error("Set MESA_DB_PATH to a readable directory on the original /data volume.");
  }
  if (directory !== mount && !directory.startsWith(mount + sep)) {
    throw new Error("The resolved SQLite directory must stay inside /data.");
  }
}
