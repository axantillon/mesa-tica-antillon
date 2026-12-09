import { useEffect, useRef } from "react";

import { crc } from "./money.ts";
import type { Correction } from "./types.ts";

export function CorrectionSummary({
  correction,
  recorded,
  focus = false,
  orderingClosed = false,
  basketLocked = false,
}: {
  correction: Correction;
  recorded: boolean;
  focus?: boolean;
  orderingClosed?: boolean;
  basketLocked?: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focus || location.hash === "#correction") heading.current?.focus();
  }, [focus]);
  if (!correction.closed && !correction.issues.length) return null;
  const hasUnavailableDish = correction.issues.some(
    (issue) => issue.reasons.includes("sold-out") || issue.reasons.includes("removed"),
  );
  return (
    <section className="notice" aria-labelledby="correction">
      <h2 id="correction" ref={heading} tabIndex={-1}>
        {recorded ? "Order not placed" : "Review the changes"}
      </h2>
      {correction.closed && (
        <p>
          {recorded
            ? "Ordering had closed when the restaurant decided this attempt."
            : "Ordering is closed."}
        </p>
      )}
      {correction.issues.length > 0 && (
        <ul>
          {correction.issues.map((issue) => (
            <li key={issue.dishId}>
              {basketLocked ? (
                issue.name
              ) : (
                <a href={`/cart#dish-${encodeURIComponent(issue.dishId)}`}>{issue.name}</a>
              )}
              {issue.reasons.includes("renamed") && ` · Now named ${issue.observedName}`}
              {issue.reasons.includes("repriced") &&
                ` · ${crc(issue.reviewedUnitCRC)} → ${crc(issue.observedUnitCRC ?? 0)} each`}
              {issue.reasons.includes("sold-out") && " · Sold out"}
              {issue.reasons.includes("removed") && " · Removed from the menu"}
            </li>
          ))}
        </ul>
      )}
      {!basketLocked && (
        <p>
          {hasUnavailableDish
            ? "Remove unavailable dishes or choose replacements from the menu."
            : "Your quantities are saved."}{" "}
          {orderingClosed
            ? "You can review your order when ordering reopens."
            : "Review the current total before placing your order."}
        </p>
      )}
    </section>
  );
}
