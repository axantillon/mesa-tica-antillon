import { openVerified, readVerified, transaction } from "../db/open.ts";
import { resolveConfig } from "../operations/config.ts";
import { insertAcceptedOrder } from "../orders/accepted-order.ts";
import { readMenu } from "../restaurant/menu.ts";
import type { Dish } from "../restaurant/menu.ts";
import { findDecision } from "./read-decision.ts";
import type { Basket, Issue, ReviewedLine } from "./types.ts";

export function compareLine(row: ReviewedLine, dish?: Dish): Issue | null {
  const reasons: Issue["reasons"] = [];
  if (!dish) reasons.push("removed");
  else {
    if (dish.name !== row.name) reasons.push("renamed");
    if (dish.unitCRC !== row.unitCRC) reasons.push("repriced");
    if (!dish.available) reasons.push("sold-out");
  }
  if (!reasons.length) return null;
  return {
    dishId: row.dishId,
    name: row.name,
    quantity: row.quantity,
    reviewedUnitCRC: row.unitCRC,
    observedName: dish?.name,
    observedUnitCRC: dish?.unitCRC,
    reasons,
  };
}

export function decideCheckout(digest: string, basket: Basket, config = resolveConfig()) {
  const canonical = JSON.stringify(basket);
  try {
    const db = openVerified(config, false);
    try {
      return transaction(db, "write", () => {
        const existing = findDecision(db, digest, config.origin, canonical);
        if (existing.outcome !== "unknown") return existing;
        const now = new Date();
        const { dishes, service } = readMenu(db, now);
        const issues = basket.rows
          .map((row) =>
            compareLine(
              row,
              dishes.find((dish) => dish.id === row.dishId),
            ),
          )
          .filter((issue) => issue !== null);
        const correction =
          !service.open || issues.length ? { closed: !service.open, issues } : null;
        const instant = now.toISOString();
        const id = correction ? null : insertAcceptedOrder(db, basket, instant);
        db.prepare("INSERT INTO checkout_decisions VALUES (?, ?, ?, ?, ?, ?)").run(
          digest,
          canonical,
          correction ? "rejected" : "accepted",
          instant,
          correction ? JSON.stringify(correction) : null,
          id,
        );
        return findDecision(db, digest, config.origin);
      });
    } finally {
      db.close();
    }
  } catch (error) {
    // A separate consistent lookup can establish whether the commit actually reached SQLite.
    const verified = readVerified(
      (db) => findDecision(db, digest, config.origin, canonical),
      config,
    );
    if (verified.outcome !== "unknown") return verified;
    throw error;
  }
}
