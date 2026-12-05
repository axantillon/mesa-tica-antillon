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

export function progressAnnouncement(snapshot: GuestSummary, stale: boolean, recovered = false) {
  const status = stale
    ? `${staleWarning(snapshot)} Last known status: ${snapshot.status}. At that check, the instructions were: `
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
    <section className="panel" aria-labelledby="progress-heading">
      <h2 id="progress-heading">Order progress</h2>
      {freshness === "checking" && (
        <p>{confirmation ? "Checking for current progress…" : "Checking your order…"}</p>
      )}
      {freshness === "invalid" && (
        <p className="notice">{confirmation ? invalidConfirmation : invalidLink}</p>
      )}
      {freshness === "unavailable" && <p className="notice">{firstFailure}</p>}
      {freshness === "last-known" && (
        <div className="notice">
          <p>Order updates are unavailable.</p>
          {snapshot && <p>{staleWarning(snapshot)}</p>}
        </div>
      )}
      {freshness === "checking" && snapshot && <p>{staleWarning(snapshot)}</p>}
      {snapshot && (
        <>
          <p className="status-word">
            {stale ? "Last known status · " : ""}
            {snapshot.status}
          </p>
          {snapshot.checkedAt && <p>Last checked {restaurantTime(snapshot.checkedAt)}</p>}
          <p>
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
