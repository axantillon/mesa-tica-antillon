import type { Status } from "../ordering/types.ts";
import { localTime } from "./format.ts";

export function TicketStatus({ status, label }: { status: Status; label?: string }) {
  return (
    <span
      className="staff-status"
      data-status={status}
      role={label ? "group" : undefined}
      aria-label={label}
    >
      {status}
    </span>
  );
}

export function LastChecked({ at }: { at: string }) {
  return (
    <p className="muted staff-check">
      Last checked <time dateTime={at}>{localTime(at)} (Costa Rica)</time>
    </p>
  );
}
