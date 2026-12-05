import type { GuestSummary } from "../ordering/types.ts";
import { isGuestSummary, isInstant } from "../orders/guest-fields.ts";

export const checkDeadline = 4000;

export type TrackingSnapshot = GuestSummary & { checkedAt: string };
export type TrackingResult =
  | { kind: "current"; summary: TrackingSnapshot }
  | { kind: "invalid" }
  | { kind: "unavailable" };

export async function readSnapshot(token: string, signal: AbortSignal): Promise<TrackingResult> {
  try {
    const response = await fetch("/api/tracking", {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      signal,
    });
    if (response.status === 200 || response.status === 401) {
      const body: unknown = await response.json();
      if (response.status === 200 && isGuestSummary(body) && isInstant(body.checkedAt))
        return { kind: "current", summary: { ...body, checkedAt: body.checkedAt } };
      if (
        response.status === 401 &&
        body &&
        typeof body === "object" &&
        Object.keys(body).length === 1 &&
        "error" in body &&
        body.error === "invalid-link"
      )
        return { kind: "invalid" };
    }
  } catch {
    return { kind: "unavailable" };
  }
  return { kind: "unavailable" };
}
