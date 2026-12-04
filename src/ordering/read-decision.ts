import type { DatabaseSync } from "node:sqlite";

import { readVerified } from "../db/open.ts";
import { resolveConfig } from "../operations/config.ts";
import { guestSummary } from "../orders/guest-summary.ts";
import type { Outcome } from "./types.ts";

export function findDecision(
  db: DatabaseSync,
  digest: string,
  origin: string,
  canonical?: string,
): Outcome {
  const decision = db.prepare("SELECT * FROM checkout_decisions WHERE digest = ?").get(digest);
  if (!decision) return { outcome: "unknown" };
  const mismatch =
    canonical !== undefined && decision.canonical !== canonical ? { mismatch: true } : {};
  if (decision.outcome === "rejected")
    return {
      outcome: "rejected",
      decidedAt: String(decision.decided_at),
      correction: JSON.parse(String(decision.corrections)),
      ...mismatch,
    };
  const id = Number(decision.order_id);
  const token = db
    .prepare("SELECT tracking_token FROM orders WHERE id = ?")
    .get(id)?.tracking_token;
  return {
    outcome: "accepted",
    summary: guestSummary(db, id),
    trackingUrl: `${origin}/track#${token}`,
    ...mismatch,
  };
}

export function readDecision(digest: string, config = resolveConfig()) {
  return readVerified((db) => findDecision(db, digest, config.origin), config);
}
