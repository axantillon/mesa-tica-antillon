import type { Receipt } from "./browser-state.ts";
import { rowSubtotal, sumCRC } from "./money.ts";
import { trackingToken } from "./tracking-token.ts";
import type { GuestSummary } from "./types.ts";

export function isGuestSummary(value: unknown): value is GuestSummary {
  if (!value || typeof value !== "object") return false;
  const data = value as GuestSummary;
  try {
    return (
      typeof data.pickupNumber === "string" &&
      Boolean(data.pickupNumber) &&
      Number.isFinite(Date.parse(data.submittedAt)) &&
      ["Received", "Preparing", "Ready", "Collected", "Cancelled"].includes(data.status) &&
      typeof data.guidance === "string" &&
      Boolean(data.guidance) &&
      Array.isArray(data.lines) &&
      data.lines.length > 0 &&
      data.lines.every(
        (line) =>
          typeof line.name === "string" &&
          rowSubtotal(line.quantity, line.unitCRC) === line.subtotalCRC,
      ) &&
      sumCRC(data.lines.map((line) => line.subtotalCRC)) === data.totalCRC &&
      (data.status !== "Cancelled" ||
        (typeof data.cancellationReason === "string" &&
          typeof data.demoContact?.label === "string" &&
          typeof data.demoContact.address === "string"))
    );
  } catch {
    return false;
  }
}

export async function readProgress(receipt: Receipt) {
  const token = trackingToken(receipt.accepted.trackingUrl);
  if (!token) return { kind: "unavailable" } as const;
  try {
    const response = await fetch("/api/tracking", {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      credentials: "omit",
      signal: AbortSignal.timeout(6500),
    });
    const body = await response.json();
    if (response.status === 401 && body?.error === "invalid-link")
      return { kind: "invalid" } as const;
    const proof = receipt.accepted.summary;
    if (
      response.ok &&
      isGuestSummary(body) &&
      Number.isFinite(Date.parse(body.checkedAt ?? "")) &&
      body.pickupNumber === proof.pickupNumber &&
      body.submittedAt === proof.submittedAt &&
      body.totalCRC === proof.totalCRC &&
      body.lines.length === proof.lines.length &&
      body.lines.every((line, index) => {
        const saved = proof.lines[index];
        return (
          line.name === saved.name &&
          line.quantity === saved.quantity &&
          line.unitCRC === saved.unitCRC &&
          line.subtotalCRC === saved.subtotalCRC
        );
      })
    ) {
      return { kind: "current", summary: body } as const;
    }
  } catch {
    return { kind: "unavailable" } as const;
  }
  return { kind: "unavailable" } as const;
}
