import { openVerified, transaction } from "../db/open.ts";
import type { resolveConfig } from "../operations/config.ts";
import type { Status } from "../ordering/types.ts";
import { resolveSession } from "../staff/session.ts";
import { lifecycle } from "../staff/types.ts";
import { findAcceptedTicket } from "./accepted-order.ts";
import { staffDetail } from "./staff-detail.ts";

export type Change = { sessionId: string; expectedRevision: number } & (
  | { target: Exclude<Status, "Cancelled"> }
  | { target: "Cancelled"; reason: string; confirmed: boolean }
);

export function fulfill(
  config: ReturnType<typeof resolveConfig>,
  token: string,
  id: number,
  change: Change,
) {
  const db = openVerified(config, false);
  try {
    return transaction(db, "write", () => {
      const now = new Date();
      const session = resolveSession(db, token, now);
      if (session.status !== 200) return { status: session.status } as const;
      if (session.identity.sessionId !== change.sessionId) return { status: 403 } as const;
      const ticket = findAcceptedTicket(db, id);
      if (!ticket) return { status: 404 } as const;

      if (ticket.revision !== change.expectedRevision) {
        return {
          status: 409,
          attemptedTarget: change.target,
          pickupNumber: ticket.pickupNumber,
          detail: staffDetail(db, id, session.identity, now, ticket),
        } as const;
      }

      if (!lifecycle[ticket.status].includes(change.target)) {
        return {
          status: 422,
          error: "That change is unavailable from the current status. Review the ticket.",
        } as const;
      }
      if (change.target === "Cancelled" && (!change.confirmed || !change.reason.trim())) {
        return {
          status: 422,
          error: "Enter a reason for the guest and confirm cancellation.",
        } as const;
      }

      const next = ticket.revision + 1;
      const write = db
        .prepare(`UPDATE orders SET status = ?, revision = ?
        WHERE id = ? AND revision = ? AND status = ?`)
        .run(change.target, next, id, ticket.revision, ticket.status);
      if (write.changes !== 1) throw new Error("Ticket changed during decision");
      db.prepare(`INSERT INTO order_events
        (order_id, revision, previous_status, status, occurred_at, source, employee_id, reason)
        VALUES (?, ?, ?, ?, ?, 'employee', ?, ?)`).run(
        id,
        next,
        ticket.status,
        change.target,
        now.toISOString(),
        session.identity.employeeId,
        change.target === "Cancelled" ? change.reason : null,
      );
      const detail = staffDetail(db, id, session.identity, now);
      if (!detail) throw new Error("Committed ticket snapshot unavailable");
      return { status: 200, detail } as const;
    });
  } finally {
    db.close();
  }
}
