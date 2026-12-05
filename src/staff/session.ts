import { createHash, randomBytes } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

import { openVerified, readVerified, transaction } from "../db/open.ts";
import type { resolveConfig } from "../operations/config.ts";
import { verifyStaffPassword } from "../operations/provision-staff.ts";
import type { StaffIdentity } from "./types.ts";

export const cookieName = "mesa_staff";
const sessionSeconds = 8 * 60 * 60;
const throttleWindow = 60_000;
const dummyVerifier = `scrypt:0${"0".repeat(31)}:${"0".repeat(128)}`;
const failures = new Map<string, number>();
let totalFailures = 0;
let resetAt = 0;

type Config = ReturnType<typeof resolveConfig>;
type Account = { id: string; enabled: number; password_verifier: string };
type SessionRecord = StaffIdentity & { enabled: number };

const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export function cookieToken(request: Request) {
  const parts = (request.headers.get("cookie") ?? "")
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.startsWith(cookieName + "="));
  const value = parts[0]?.slice(cookieName.length + 1);
  return parts.length === 1 && value && /^[\w-]{43}$/.test(value) ? value : null;
}

export function sessionCookie(config: Config, token = "") {
  return `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${token ? sessionSeconds : 0}${config.secureCookies ? "; Secure" : ""}`;
}

export function resolveSession(db: DatabaseSync, token: string | null, now: Date) {
  const record = token
    ? (db
        .prepare(`SELECT s.public_id AS sessionId, s.expires_at AS expiresAt,
        e.id AS employeeId, e.name AS employeeName, e.enabled
      FROM staff_sessions s JOIN employees e ON e.id = s.employee_id
      WHERE s.digest = ? AND s.expires_at > ?`)
        .get(digest(token), now.toISOString()) as SessionRecord | undefined)
    : undefined;
  if (!record) return { status: 401 } as const;
  const { enabled, ...identity } = record;
  if (!enabled) return { status: 403 } as const;
  return { status: 200, identity } as const;
}

export function signIn(config: Config, login: string, password: string, previous: string | null) {
  const key = login.trim().toLowerCase();
  const instant = new Date().getTime();
  if (instant >= resetAt) {
    failures.clear();
    totalFailures = 0;
    resetAt = instant + throttleWindow;
  }
  const count = failures.get(key) ?? 0;
  if (count >= 5 || totalFailures >= 30) return { status: 429 } as const;

  const account = readVerified(
    (db) =>
      db
        .prepare("SELECT id, enabled, password_verifier FROM employees WHERE login = ?")
        .get(key) as Account | undefined,
    config,
  );
  const matches = verifyStaffPassword(password, account?.password_verifier ?? dummyVerifier);
  if (!matches || !account?.enabled) {
    failures.set(key, count + 1);
    totalFailures++;
    return { status: 401 } as const;
  }

  const db = openVerified(config, false);
  try {
    return transaction(db, "write", () => {
      const now = new Date();
      const token = randomBytes(32).toString("base64url");
      const sessionId = randomBytes(16).toString("base64url");
      const expiresAt = new Date(now.getTime() + sessionSeconds * 1000).toISOString();
      const result = db
        .prepare(`INSERT INTO staff_sessions (digest, public_id, employee_id, expires_at)
        SELECT ?, ?, id, ? FROM employees WHERE id = ? AND enabled = 1 AND password_verifier = ?`)
        .run(digest(token), sessionId, expiresAt, account.id, account.password_verifier);
      if (result.changes !== 1) return { status: 401 } as const;
      db.prepare("DELETE FROM staff_sessions WHERE expires_at <= ?").run(now.toISOString());
      if (previous) db.prepare("DELETE FROM staff_sessions WHERE digest = ?").run(digest(previous));
      const session = resolveSession(db, token, now);
      if (session.status !== 200) throw new Error("Sign-in could not be verified");
      return {
        status: 200,
        token,
        identity: session.identity,
        checkedAt: now.toISOString(),
      } as const;
    });
  } finally {
    db.close();
  }
}

export function signOut(config: Config, token: string | null) {
  if (!token) return;
  const db = openVerified(config, false);
  try {
    transaction(db, "write", () =>
      db.prepare("DELETE FROM staff_sessions WHERE digest = ?").run(digest(token)),
    );
  } finally {
    db.close();
  }
}
