import type { DatabaseSync } from "node:sqlite";

import { staffTicketId } from "../staff/types.ts";
import { hasCompleteHistory, lifecycle } from "../staff/types.ts";
import type { StaffDetail, StaffEvent, StaffIdentity } from "../staff/types.ts";
import { findAcceptedTicket } from "./accepted-order.ts";
import type { Ticket } from "./accepted-order.ts";

export function staffDetail(
  db: DatabaseSync,
  id: number,
  identity: StaffIdentity,
  now: Date,
  ticket: Ticket | undefined = findAcceptedTicket(db, id),
): StaffDetail | undefined {
  if (!ticket) return undefined;
  if (!ticket.rows.length) throw new Error("Accepted meal unavailable");
  const events = db
    .prepare(`SELECT h.revision, h.previous_status AS previousStatus,
    h.status, h.occurred_at AS occurredAt, h.source, e.name AS employeeName, h.reason
    FROM order_events h LEFT JOIN employees e ON e.id = h.employee_id
    WHERE h.order_id = ? ORDER BY h.revision`)
    .all(id) as (StaffEvent & { reason: string | null })[];
  const latest = events.at(-1);
  if (!latest || !hasCompleteHistory(events, ticket.status, ticket.revision)) {
    throw new Error("Incomplete ticket history");
  }
  const { pickupNumber, submittedAt, totalCRC, revision, status } = ticket;
  return {
    ...identity,
    kind: "detail",
    id: staffTicketId(id),
    pickupNumber,
    submittedAt,
    totalCRC,
    revision,
    status,
    lines: ticket.rows.map(({ name, quantity, unitCRC, subtotalCRC }) => ({
      name,
      quantity,
      unitCRC,
      subtotalCRC,
    })),
    checkedAt: now.toISOString(),
    allowedActions: lifecycle[status],
    ...(latest.reason !== null && { cancellationReason: latest.reason }),
    history: events.map(
      ({ revision: step, previousStatus, status: result, occurredAt, source, employeeName }) => ({
        revision: step,
        previousStatus,
        status: result,
        occurredAt,
        source,
        employeeName,
      }),
    ),
  };
}
