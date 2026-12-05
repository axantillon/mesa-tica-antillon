import type { AcceptedLine, Status } from "../ordering/types.ts";

export const statuses = ["Received", "Preparing", "Ready", "Collected", "Cancelled"] as const;
export const filters = ["Active", ...statuses, "All"] as const;
export type Filter = (typeof filters)[number];
export const isFilter = (value: unknown): value is Filter =>
  filters.some((filter) => filter === value);
export const isStatus = (value: unknown): value is Status =>
  statuses.some((status) => status === value);

export const lifecycle: Record<Status, readonly Status[]> = {
  Received: ["Preparing", "Cancelled"],
  Preparing: ["Ready", "Cancelled"],
  Ready: ["Collected", "Cancelled"],
  Collected: [],
  Cancelled: [],
};

export type StaffIdentity = {
  sessionId: string;
  employeeId: string;
  employeeName: string;
  expiresAt: string;
};

export type QueueRow = {
  id: string;
  pickupNumber: string;
  submittedAt: string;
  status: Status;
  lines: Pick<AcceptedLine, "name" | "quantity">[];
};

export type QueueSnapshot = StaffIdentity & {
  kind: "queue";
  filter: Filter;
  checkedAt: string;
  rows: QueueRow[];
};

export type StaffEvent = {
  revision: number;
  previousStatus: Status | null;
  status: Status;
  occurredAt: string;
  source: "checkout" | "employee";
  employeeName: string | null;
};

export function hasCompleteHistory(
  history: readonly StaffEvent[],
  status: Status,
  revision: number,
) {
  return (
    history.length === revision + 1 &&
    history.at(-1)?.status === status &&
    history.every(
      (event, index) =>
        event.revision === index &&
        event.previousStatus === (history[index - 1]?.status ?? null) &&
        (index === 0
          ? event.status === "Received" &&
            event.source === "checkout" &&
            event.employeeName === null
          : event.source === "employee" && Boolean(event.employeeName)),
    )
  );
}

export type StaffDetail = StaffIdentity &
  Omit<QueueRow, "lines"> & {
    kind: "detail";
    totalCRC: number;
    revision: number;
    lines: AcceptedLine[];
    checkedAt: string;
    allowedActions: readonly Status[];
    cancellationReason?: string;
    history: StaffEvent[];
  };

export type StaffSnapshot = QueueSnapshot | StaffDetail;

export const staffTicketId = (id: number) => `ticket-${id}`;

export function parseTicketId(input: string) {
  if (!/^ticket-[1-9]\d*$/.test(input)) return null;
  const id = Number(input.slice(7));
  return Number.isSafeInteger(id) ? id : null;
}
