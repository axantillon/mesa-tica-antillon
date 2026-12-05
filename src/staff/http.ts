import type { DatabaseSync } from "node:sqlite";

import { readVerified } from "../db/open.ts";
import { resolveConfig } from "../operations/config.ts";
import { cookieToken, resolveSession } from "./session.ts";
import type { StaffIdentity } from "./types.ts";

const errors = {
  400: "The request was invalid. Check the fields and try again.",
  401: "Sign in with an authorized staff account. Check your login and password.",
  403: "An authorized staff sign-in is required.",
  404: "This ticket could not be opened. Return to the queue.",
  405: "This request method is unavailable.",
  415: "Send the request as JSON.",
  429: "Too many sign-in attempts. Wait a minute and try again.",
  503: "Staff service is unavailable. Check the connection and try again.",
} as const;

export function staffReply(body: unknown, status = 200, headers?: HeadersInit) {
  const fields = new Headers(headers);
  fields.set("Cache-Control", "private, no-store");
  return status === 204
    ? new Response(null, { status, headers: fields })
    : Response.json(body, { status, headers: fields });
}

export function staffError(status: keyof typeof errors, headers?: HeadersInit) {
  return staffReply({ error: errors[status] }, status, headers);
}

export const onlyPost = () => staffError(405, { Allow: "POST" });
export const onlyGet = () => staffError(405, { Allow: "GET" });
export const search = (request: Request) => new URL(request.url).searchParams;

export function exactFields(value: unknown, ...keys: string[]): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return (
    Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key))
  );
}

export async function staffBody(request: Request, origin: string) {
  if (request.headers.get("origin") !== origin) return staffError(403);
  if (search(request).size) return staffError(400);
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json"
  ) {
    return staffError(415);
  }
  try {
    return { body: (await request.json()) as unknown };
  } catch {
    return staffError(400);
  }
}

export async function staffRoute(action: () => Response | Promise<Response>) {
  try {
    return await action();
  } catch {
    return staffError(503);
  }
}

export function authorizedRead(
  request: Request,
  read: (db: DatabaseSync, identity: StaffIdentity, now: Date) => Response,
) {
  const token = cookieToken(request);
  if (!token) return staffError(401);
  return readVerified((db) => {
    const now = new Date();
    const session = resolveSession(db, token, now);
    return session.status === 200 ? read(db, session.identity, now) : staffError(session.status);
  }, resolveConfig());
}

export type TicketParams = { params: Promise<{ id: string }> };
