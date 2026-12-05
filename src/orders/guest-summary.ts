import type { DatabaseSync } from "node:sqlite";

import { transaction } from "../db/open.ts";
import type { GuestSummary, Status } from "../ordering/types.ts";
import { readRestaurant } from "../restaurant/menu.ts";
import type { Restaurant } from "../restaurant/menu.ts";
import { acceptedTicket } from "./accepted-order.ts";
import { isGuestSummary } from "./guest-fields.ts";

function guestGuidance(status: Status, number: string, instruction: string) {
  const actions: Record<Status, string> = {
    Received: "The restaurant received your order. Wait for Ready. You’ll pay at collection.",
    Preparing: "The kitchen is preparing your order. Wait for Ready. You’ll pay at collection.",
    Ready: `${instruction} Order number ${number}.`,
    Collected: "Your order was collected. Pickup is finished.",
    Cancelled: "The restaurant cancelled your order. There is no meal to collect.",
  };
  return actions[status];
}

export function guestSummary(db: DatabaseSync, id: number, settings?: Restaurant): GuestSummary {
  if (!db.isTransaction) return transaction(db, "read", () => guestSummary(db, id, settings));
  const ticket = acceptedTicket(db, id);
  const restaurant = settings ?? readRestaurant(db);
  const { pickupNumber, submittedAt, totalCRC, status } = ticket;
  const event = db
    .prepare("SELECT status, reason FROM order_events WHERE order_id = ? AND revision = ?")
    .get(id, ticket.revision);
  if (event?.status !== status) throw new Error("Committed status unavailable");
  const summary = {
    pickupNumber,
    submittedAt,
    totalCRC,
    status,
    guidance: guestGuidance(status, pickupNumber, restaurant.pickupInstructions),
    lines: ticket.rows.map(({ name, quantity, unitCRC, subtotalCRC }) => ({
      name,
      quantity,
      unitCRC,
      subtotalCRC,
    })),
    ...(status === "Cancelled" && {
      cancellationReason: event.reason,
      demoContact: { label: restaurant.demoLabel, address: restaurant.demoAddress },
    }),
  };
  if (!isGuestSummary(summary)) throw new Error("Accepted summary unavailable");
  return summary;
}
