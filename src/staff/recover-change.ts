import type { Choice } from "./change-action.ts";
import { actionLabel } from "./change-action.ts";
import { localTime } from "./format.ts";
import { hasCompleteHistory } from "./types.ts";
import type { StaffDetail } from "./types.ts";

export function operatorHandoff(number: string) {
  return `The meal was handed over and order ${number} is Cancelled. Take the pickup number and the completed handoff to the shift operator.`;
}

export function waitingForChange(choice: Choice) {
  return choice.target === "Collected"
    ? `The meal for order ${choice.pickupNumber} was handed over. Check whether collection was recorded. If checks keep failing, bring the number and the completed handoff to the shift operator.`
    : `The result of ${actionLabel(choice.target)} for order ${choice.pickupNumber} is uncertain. Check the ticket and history before choosing another action.`;
}

export function reconcileChange(choice: Choice, detail: StaffDetail) {
  if (
    detail.id !== choice.ticketId ||
    detail.revision < choice.revision ||
    !hasCompleteHistory(detail.history, detail.status, detail.revision) ||
    detail.history[choice.revision]?.status !== choice.displayedStatus
  )
    return null;

  const event = detail.history[choice.revision + 1];
  if (!event) {
    const pending = choice.target === "Collected" ? "Collection" : actionLabel(choice.target);
    return `${pending} has yet to appear for order ${choice.pickupNumber} as of the check at ${localTime(detail.checkedAt)}. You can check again or review the ticket and make a fresh choice.`;
  }
  const recorded = `Order ${choice.pickupNumber} changed to ${event.status}, recorded by ${event.employeeName} at ${localTime(event.occurredAt)} (Costa Rica). Current status is ${detail.status}.`;
  return choice.target === "Collected" && event.status === "Cancelled"
    ? `${recorded} ${operatorHandoff(choice.pickupNumber)}`
    : recorded;
}
