import { Live } from "../components/ui/primitives.tsx";
import type { GuestSummary } from "../ordering/types.ts";

const localDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Costa_Rica",
  dateStyle: "medium",
  timeStyle: "short",
});

export const invalidLink = "Check the full saved link.";
export const invalidConfirmation =
  "The saved link cannot verify this order’s current progress. Check the full saved link.";
export const firstFailure =
  "Updates are unavailable. We haven’t confirmed this order’s status. We’ll check again.";

export function restaurantTime(instant: string) {
  return <time dateTime={instant}>{localDate.format(new Date(instant))} (Costa Rica)</time>;
}

export function staleWarning(snapshot: GuestSummary) {
  return snapshot.status === "Ready"
    ? "Current readiness is unknown."
    : "The status may be out of date.";
}

const waitForReady = "Wait for a fresh Ready update before heading to the counter.";

export function progressAnnouncement(snapshot: GuestSummary, stale: boolean, recovered = false) {
  const status = stale
    ? `${staleWarning(snapshot)} ${snapshot.status === "Ready" ? `${waitForReady} ` : ""}Last known status: ${snapshot.status}. At that check, the instructions were: `
    : `${recovered ? "Order updates restored. " : ""}Current status: ${snapshot.status}. `;
  const cancellation = snapshot.demoContact
    ? ` Reason: ${snapshot.cancellationReason}. ${snapshot.demoContact.label}: ${snapshot.demoContact.address}.`
    : "";
  return status + snapshot.guidance + cancellation;
}

export type Freshness = "checking" | "current" | "last-known" | "unavailable" | "invalid";

export function Progress({
  freshness,
  snapshot,
  announcement,
  confirmation = false,
}: {
  freshness: Freshness;
  snapshot: GuestSummary | null;
  announcement: string;
  confirmation?: boolean;
}) {
  const stale = freshness === "last-known" || (freshness === "checking" && snapshot !== null);
  return (
    <section
      className="status-card progress-card"
      aria-labelledby="progress-heading"
      data-freshness={freshness}
    >
      <h2 id="progress-heading">Order progress</h2>
      {freshness === "checking" && !snapshot && (
        <p>{confirmation ? "Checking for current progress…" : "Checking your order…"}</p>
      )}
      {freshness === "invalid" && (
        <p>{confirmation ? invalidConfirmation : `We can’t open this order. ${invalidLink}`}</p>
      )}
      {freshness === "unavailable" && <p>{firstFailure}</p>}
      {stale && (
        <div className="progress-warning">
          <p className="status-meta">
            {freshness === "checking"
              ? "Checking for current progress…"
              : "Order updates are unavailable."}
          </p>
          {snapshot && (
            <p>
              <strong>{staleWarning(snapshot)}</strong>
            </p>
          )}
          <p>
            {snapshot?.status === "Ready"
              ? waitForReady
              : confirmation
                ? "Open tracking for a fresh update."
                : "We’ll check again."}
          </p>
        </div>
      )}
      {snapshot && (
        <>
          <p className="status-word">
            {stale && <span>Last known status · </span>}
            {snapshot.status}
          </p>
          {snapshot.checkedAt ? (
            <p className="status-meta">Last checked {restaurantTime(snapshot.checkedAt)}</p>
          ) : (
            confirmation && <p className="status-meta">Status reported with confirmation.</p>
          )}
          <p className={stale ? "progress-history" : "progress-next"}>
            {stale ? (
              <>
                Last-known instructions · <q>{snapshot.guidance}</q>
              </>
            ) : (
              snapshot.guidance
            )}
          </p>
          {snapshot.cancellationReason && (
            <p className="cancellation-reason">Reason · {snapshot.cancellationReason}</p>
          )}
          {snapshot.demoContact && (
            <p>
              {snapshot.demoContact.label} · {snapshot.demoContact.address}
            </p>
          )}
        </>
      )}
      <div className="spoken-progress">
        <Live>{announcement}</Live>
      </div>
    </section>
  );
}
