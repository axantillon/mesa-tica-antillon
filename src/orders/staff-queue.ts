import type { DatabaseSync } from "node:sqlite";

import { staffTicketId } from "../staff/types.ts";
import type { Filter, QueueRow } from "../staff/types.ts";

type Row = Omit<QueueRow, "id" | "lines"> & {
  id: number;
  name: string | null;
  quantity: number | null;
};

export function staffQueue(db: DatabaseSync, filter: Filter) {
  const rows = db
    .prepare(`SELECT o.id, o.pickup_number AS pickupNumber, o.submitted_at AS submittedAt,
    o.status, l.name, l.quantity FROM orders o LEFT JOIN order_lines l ON l.order_id = o.id
    WHERE ? = 'All' OR (? = 'Active' AND o.status IN ('Received','Preparing','Ready')) OR o.status = ?
    ORDER BY o.submitted_at,
      CASE WHEN o.pickup_number NOT GLOB '*[^0-9]*' THEN length(ltrim(o.pickup_number, '0')) END,
      CASE WHEN o.pickup_number NOT GLOB '*[^0-9]*' THEN ltrim(o.pickup_number, '0') END,
      o.pickup_number, l.position`)
    .all(filter, filter, filter) as Row[];
  const orders = new Map<number, QueueRow>();
  for (const { id, name, quantity, ...order } of rows) {
    if (name === null || quantity === null) throw new Error("Accepted meal unavailable");
    let item = orders.get(id);
    if (!item) {
      item = { ...order, id: staffTicketId(id), lines: [] };
      orders.set(id, item);
    }
    item.lines.push({ name, quantity });
  }
  return [...orders.values()];
}
