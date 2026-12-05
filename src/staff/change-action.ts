import type { Status } from "../ordering/types.ts";
import type { StaffDetail } from "./types.ts";

export type Choice = {
  sessionId: string;
  employeeId: string;
  ticketId: string;
  pickupNumber: string;
  displayedStatus: Status;
  revision: number;
  target: Status;
};

const labels: Record<Status, string> = {
  Received: "Mark Received",
  Preparing: "Mark Preparing",
  Ready: "Mark Ready",
  Collected: "Mark Collected",
  Cancelled: "Cancel order",
};

export const actionLabel = (status: Status) => labels[status];

export function choose(detail: StaffDetail, target: Status): Choice {
  return {
    sessionId: detail.sessionId,
    employeeId: detail.employeeId,
    ticketId: detail.id,
    pickupNumber: detail.pickupNumber,
    displayedStatus: detail.status,
    revision: detail.revision,
    target,
  };
}

export function changeBody(choice: Choice, reason?: string) {
  return {
    sessionId: choice.sessionId,
    expectedRevision: choice.revision,
    target: choice.target,
    ...(reason === undefined ? {} : { reason, confirmed: true }),
  };
}
