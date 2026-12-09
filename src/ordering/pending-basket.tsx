"use client";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button, Live } from "../components/ui/primitives.tsx";
import { onReturn } from "./browser-state.ts";
import type { Pending, Receipt } from "./browser-state.ts";
import { CorrectionSummary } from "./correction.tsx";
import { MealLines } from "./meal-lines.tsx";
import { openReceipt, ReceiptView } from "./receipt.tsx";
import { resolveAttempt } from "./submit-attempt.ts";
import type { Rejected } from "./types.ts";

export function PendingBasket({ pending }: { pending: Pending }) {
  const [message, setMessage] = useState("We don’t know yet whether your order was accepted.");
  const [busy, setBusy] = useState(false);
  const [unsaved, setUnsaved] = useState<Receipt>();
  const [rejection, setRejection] = useState<Rejected>();
  const active = useRef(false);
  const run = useCallback(
    async (send: boolean) => {
      if (active.current) return;
      active.current = true;
      setBusy(true);
      setMessage(
        send ? "Retrying your saved order…" : "Checking for the restaurant’s recorded decision…",
      );
      try {
        const result = await resolveAttempt(pending, send);
        if (result.kind === "accepted") openReceipt(result.id);
        else if (result.kind === "rejected") location.assign("/cart#correction");
        else if (result.kind === "superseded" && result.latest) openReceipt(result.latest);
        else if (result.kind === "unsaved") {
          if (result.result.outcome === "accepted") {
            setUnsaved({ id: result.id, accepted: result.result, progress: result.result.summary });
            setMessage("Your order is confirmed. This browser couldn’t save the confirmation.");
          } else {
            setRejection(result.result);
            setMessage(
              "The restaurant rejected this attempt. Try Check order again to restore editing on this browser.",
            );
          }
        } else if (unsaved) {
          setMessage("Your order is confirmed. This browser still couldn’t save the confirmation.");
        } else if (rejection) {
          setMessage(
            "The restaurant rejected this attempt. Editing is still locked on this browser.",
          );
        } else {
          setMessage(
            `${send ? "The retry didn’t confirm a decision." : "The check didn’t confirm a decision."} Wait, check again or retry safely.`,
          );
        }
      } finally {
        active.current = false;
        setBusy(false);
      }
    },
    [pending, rejection, unsaved],
  );

  useEffect(() => {
    // A return can read the outcome. Only a guest press can send it.
    const check = () => {
      if (navigator.onLine) run(false);
    };
    return onReturn(check);
  }, [run]);

  if (unsaved)
    return (
      <>
        <ReceiptView receipt={unsaved} unsaved />
        <Button
          disabled={busy}
          focusableWhenDisabled
          pendingAnnouncement=""
          onClick={() => run(false)}
        >
          Check order and save confirmation
        </Button>
        <Live>{message}</Live>
      </>
    );

  return (
    <>
      <h1 className="status-heading">{rejection ? "Order decision recorded" : "Pending order"}</h1>
      {rejection && (
        <CorrectionSummary correction={rejection.correction} recorded focus basketLocked />
      )}
      <p className="status-meta status-date">Your reviewed meal is saved and locked for editing.</p>
      <div className="order-layout status-layout">
        <section className="status-card recovery-card" aria-label="Order recovery">
          <Live>{message}</Live>
          <div className="recovery-option">
            <Button
              aria-describedby="check-order-help"
              disabled={busy}
              focusableWhenDisabled
              pendingAnnouncement=""
              onClick={() => run(false)}
            >
              Check order
            </Button>
            <p id="check-order-help" className="status-meta">
              {rejection
                ? "Looks up and saves the recorded decision so you can edit your cart again."
                : "Looks up the restaurant’s recorded decision. This is a read-only check."}
            </p>
          </div>
          {!rejection && (
            <div className="recovery-option">
              <Button
                aria-describedby="retry-order-help"
                className="secondary"
                disabled={busy}
                focusableWhenDisabled
                pendingAnnouncement=""
                onClick={() => run(true)}
              >
                Retry safely
              </Button>
              <p id="retry-order-help" className="status-meta">
                Sends the same saved attempt. The restaurant can accept it only once.
              </p>
            </div>
          )}
        </section>
        <MealLines
          title="Reviewed meal"
          lines={pending.basket.rows}
          total={pending.basket.totalCRC}
          totalLabel="Reviewed total"
        />
      </div>
      <a className="action-link status-footer" href="/">
        Browse the menu
      </a>
    </>
  );
}
