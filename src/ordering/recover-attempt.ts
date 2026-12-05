import { isGuestSummary } from "../orders/guest-fields.ts";
import type { Pending } from "./browser-state.ts";
import { trackingToken } from "./tracking-token.ts";
import type { Accepted, Rejected } from "./types.ts";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}

function isCorrection(value: unknown) {
  return (
    isRecord(value) &&
    typeof value.closed === "boolean" &&
    Array.isArray(value.issues) &&
    (value.closed || value.issues.length > 0) &&
    value.issues.every(
      (issue) =>
        typeof issue?.dishId === "string" &&
        typeof issue.name === "string" &&
        Number.isSafeInteger(issue.quantity) &&
        Number.isSafeInteger(issue.reviewedUnitCRC) &&
        (issue.observedUnitCRC === undefined || Number.isSafeInteger(issue.observedUnitCRC)) &&
        Array.isArray(issue.reasons) &&
        issue.reasons.length > 0 &&
        issue.reasons.every((reason: string) =>
          ["repriced", "renamed", "sold-out", "removed"].includes(reason),
        ),
    )
  );
}

export async function requestOutcome(
  pending: Pending,
  send: boolean,
): Promise<Accepted | Rejected | null> {
  try {
    const headers: HeadersInit = { Authorization: `Bearer ${pending.secret}` };
    if (send) headers["Content-Type"] = "application/json";
    const response = await fetch(send ? "/api/checkout" : "/api/checkout/outcome", {
      method: send ? "POST" : "GET",
      headers,
      ...(send && { body: JSON.stringify(pending.basket) }),
      cache: "no-store",
      signal: AbortSignal.timeout(6500),
    });
    if (!response.ok) return null;
    const body = await response.json();
    if (
      body?.outcome === "accepted" &&
      isGuestSummary(body.summary) &&
      typeof body.trackingUrl === "string" &&
      trackingToken(body.trackingUrl)
    )
      return body as Accepted;
    if (
      body?.outcome === "rejected" &&
      typeof body.decidedAt === "string" &&
      isCorrection(body.correction)
    )
      return body as Rejected;
  } catch {
    return null;
  }
  return null;
}
