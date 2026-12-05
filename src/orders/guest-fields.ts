import { rowSubtotal, sumCRC } from "../ordering/money.ts";
import type { GuestSummary } from "../ordering/types.ts";

const statuses = ["Received", "Preparing", "Ready", "Collected", "Cancelled"];

export function isInstant(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}

function hasText(value: unknown): value is string {
  return typeof value === "string" && Boolean(value.trim());
}

export function isGuestSummary(value: unknown): value is GuestSummary {
  if (!value || typeof value !== "object") return false;
  const data = value as GuestSummary;
  try {
    return (
      hasText(data.pickupNumber) &&
      isInstant(data.submittedAt) &&
      statuses.includes(data.status) &&
      hasText(data.guidance) &&
      Array.isArray(data.lines) &&
      data.lines.length > 0 &&
      data.lines.every(
        (line) =>
          hasText(line.name) && rowSubtotal(line.quantity, line.unitCRC) === line.subtotalCRC,
      ) &&
      sumCRC(data.lines.map((line) => line.subtotalCRC)) === data.totalCRC &&
      (data.status === "Cancelled"
        ? hasText(data.cancellationReason) &&
          hasText(data.demoContact?.label) &&
          hasText(data.demoContact?.address)
        : !("cancellationReason" in data) && !("demoContact" in data))
    );
  } catch {
    return false;
  }
}
