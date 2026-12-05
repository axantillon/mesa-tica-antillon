import { readSnapshot } from "../tracking/read-snapshot.ts";
import type { TrackingResult } from "../tracking/read-snapshot.ts";
import type { Receipt } from "./browser-state.ts";
import { trackingToken } from "./tracking-token.ts";

export async function readProgress(receipt: Receipt, signal: AbortSignal): Promise<TrackingResult> {
  const token = trackingToken(receipt.accepted.trackingUrl);
  if (!token) return { kind: "unavailable" };
  const result = await readSnapshot(token, signal);
  if (result.kind !== "current") return result;

  const proof = receipt.accepted.summary;
  const data = result.summary;
  if (
    data.pickupNumber === proof.pickupNumber &&
    data.submittedAt === proof.submittedAt &&
    data.totalCRC === proof.totalCRC &&
    data.lines.length === proof.lines.length &&
    data.lines.every((line, index) => {
      const saved = proof.lines[index];
      return (
        line.name === saved.name &&
        line.quantity === saved.quantity &&
        line.unitCRC === saved.unitCRC &&
        line.subtotalCRC === saved.subtotalCRC
      );
    })
  )
    return result;

  return { kind: "unavailable" };
}
