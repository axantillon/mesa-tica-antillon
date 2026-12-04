import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { linkSync, mkdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";

export function hashStaffPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `scrypt:${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

export function verifyStaffPassword(password: string, verifier: string) {
  const [algorithm, salt, key, extra] = verifier.split(":");
  return (
    algorithm === "scrypt" &&
    /^[a-f0-9]{32}$/.test(salt) &&
    /^[a-f0-9]{128}$/.test(key) &&
    extra === undefined &&
    timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(key, "hex"))
  );
}

export function provisionCredentials(
  root: string,
  hosted: boolean,
  env: Record<string, string | undefined> = process.env,
) {
  const luis = env.MESA_LUIS_PASSWORD;
  const elena = env.MESA_ELENA_PASSWORD;
  if (luis !== undefined || elena !== undefined || hosted) {
    if (!luis?.trim() || !elena?.trim() || luis === elena)
      throw new Error("Supply both distinct employee passwords privately.");
    return { luis, elena, file: null };
  }
  const dir = join(root, ".local");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = join(dir, "staff-accounts.txt");
  const temporary = join(dir, `.staff-accounts-${randomBytes(12).toString("hex")}`);
  const account = () => randomBytes(24).toString("base64url");
  writeFileSync(temporary, `luis: ${account()}\nelena: ${account()}\n`, {
    flag: "wx",
    mode: 0o600,
  });
  try {
    linkSync(temporary, file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  } finally {
    unlinkSync(temporary);
  }
  const info = statSync(file);
  if (!info.isFile() || info.mode & 0o077)
    throw new Error("Restrict the staff sign-in file to owner-only access.");
  const saved = /^luis: ([\w-]+)\nelena: ([\w-]+)\n$/.exec(readFileSync(file, "utf8"));
  if (!saved || saved[1] === saved[2])
    throw new Error("The saved staff sign-in file is invalid. Check the original file.");
  return { luis: saved[1], elena: saved[2], file };
}

export function seedEmployees(db: DatabaseSync, passwords: { luis: string; elena: string }) {
  const insert = db.prepare("INSERT INTO employees VALUES (?, ?, ?, 1, ?)");
  insert.run("luis", "luis", "Luis", hashStaffPassword(passwords.luis));
  insert.run("elena", "elena", "Elena", hashStaffPassword(passwords.elena));
}
