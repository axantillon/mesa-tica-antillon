import type { DatabaseSync } from "node:sqlite";

import { transaction } from "../db/open.ts";
import type { GuestSummary, Status } from "../ordering/types.ts";
import { readRestaurant } from "../restaurant/menu.ts";
import { acceptedTicket } from "./accepted-order.ts";

export function guestGuidance(status: Status, number: string, counter: string) {
  const actions: Record<Status, string> = {
    Received: "Wait for Ready. You’ll pay at collection.",
    Preparing: "The kitchen is preparing your order. Wait for Ready. You’ll pay at collection.",
    Ready: `Collect at the ${counter}. Show order number ${number} and pay at collection.`,
    Collected: "Your order was collected.",
    Cancelled: "The restaurant cancelled your order.",
  };
  return actions[status];
}

export function guestSummary(db: DatabaseSync, id: number): GuestSummary {
  // Checkout already has a transaction. A standalone projection needs the same snapshot.
  if (!db.isTransaction) return transaction(db, "read", () => guestSummary(db, id));
  const ticket = acceptedTicket(db, id);
  const restaurant = readRestaurant(db);
  const { pickupNumber, submittedAt, totalCRC, status } = ticket;
  const summary = {
    pickupNumber,
    submittedAt,
    totalCRC,
    status,
    guidance: guestGuidance(status, pickupNumber, restaurant.pickupCounter),
    lines: ticket.rows.map(({ name, quantity, unitCRC, subtotalCRC }) => ({
      name,
      quantity,
      unitCRC,
      subtotalCRC,
    })),
  };
  if (status !== "Cancelled") return summary;
  const reason = db
    .prepare(
      "SELECT reason FROM order_events WHERE order_id = ? AND revision = ? AND status = 'Cancelled'",
    )
    .get(id, ticket.revision)?.reason;
  if (typeof reason !== "string" || !reason.trim())
    throw new Error("Cancellation detail unavailable");
  return {
    ...summary,
    cancellationReason: reason,
    demoContact: { label: restaurant.demoLabel, address: restaurant.demoAddress },
  };
}
