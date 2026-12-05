import { randomBytes } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

import type { Basket, ReviewedLine, Status } from "../ordering/types.ts";

export type Ticket = {
  id: number;
  pickupNumber: string;
  submittedAt: string;
  totalCRC: number;
  status: Status;
  revision: number;
  rows: ReviewedLine[];
};

export function findAcceptedTicket(db: DatabaseSync, id: number): Ticket | undefined {
  const order = db
    .prepare(`SELECT id, pickup_number AS pickupNumber, submitted_at AS submittedAt,
    total_crc AS totalCRC, status, revision FROM orders WHERE id = ?`)
    .get(id) as Omit<Ticket, "rows"> | undefined;
  if (!order) return undefined;
  const rows = db
    .prepare(`SELECT dish_id AS dishId, name, quantity, unit_crc AS unitCRC,
    subtotal_crc AS subtotalCRC FROM order_lines WHERE order_id = ? ORDER BY position`)
    .all(id) as ReviewedLine[];
  return { ...order, rows: rows.map((row) => ({ ...row })) };
}

export function acceptedTicket(db: DatabaseSync, id: number): Ticket {
  const ticket = findAcceptedTicket(db, id);
  if (!ticket) throw new Error("Accepted ticket unavailable");
  return ticket;
}

export function insertAcceptedOrder(db: DatabaseSync, basket: Basket, submittedAt: string) {
  const id = Number(
    db.prepare("SELECT coalesce(max(id), 0) + 1 AS next_id FROM orders").get()?.next_id,
  );
  const pickupNumber = String(id).padStart(3, "0");
  const trackingToken = randomBytes(32).toString("base64url");
  db.prepare("INSERT INTO orders VALUES (?, ?, ?, ?, ?, 'Received', 0)").run(
    id,
    pickupNumber,
    submittedAt,
    basket.totalCRC,
    trackingToken,
  );
  const line = db.prepare("INSERT INTO order_lines VALUES (?, ?, ?, ?, ?, ?, ?)");
  basket.rows.forEach((row, position) => {
    line.run(id, position, row.dishId, row.name, row.quantity, row.unitCRC, row.subtotalCRC);
  });
  db.prepare(
    "INSERT INTO order_events VALUES (?, 0, NULL, 'Received', ?, 'checkout', NULL, NULL)",
  ).run(id, submittedAt);
  return id;
}
