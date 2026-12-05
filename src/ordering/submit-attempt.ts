import { readState, settleAttempt } from "./browser-state.ts";
import type { Pending } from "./browser-state.ts";
import { requestOutcome } from "./recover-attempt.ts";

export async function resolveAttempt(pending: Pending, send: boolean) {
  const result = await requestOutcome(pending, send);
  if (!result) return { kind: "unresolved" } as const;
  const id = crypto.randomUUID();
  try {
    if (!(await settleAttempt(pending, result, id))) {
      const state = await readState();
      const latest = state.latestReceipt ? state.receipts[state.latestReceipt] : undefined;
      return {
        kind: "superseded",
        latest:
          result.outcome === "accepted" &&
          !state.pending &&
          !state.cart.length &&
          latest?.accepted.trackingUrl === result.trackingUrl
            ? latest.id
            : undefined,
      } as const;
    }
    return result.outcome === "accepted"
      ? ({ kind: "accepted", id } as const)
      : ({ kind: "rejected" } as const);
  } catch {
    return { kind: "unsaved", result, id } as const;
  }
}
