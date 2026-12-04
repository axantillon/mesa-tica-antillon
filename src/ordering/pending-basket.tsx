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
  const [unsaved, setUnsaved] = useState<Receipt>();
  const [rejection, setRejection] = useState<Rejected>();
  const active = useRef(false);
  const run = useCallback(
    async (send: boolean) => {
      if (active.current) return;
      active.current = true;
      setMessage(
        send ? "Retrying your saved order…" : "Checking for the restaurant’s recorded decision…",
      );
      try {
        const result = await resolveAttempt(pending, send);
        if (result.kind === "accepted") openReceipt(result.id);
        else if (result.kind === "rejected") location.assign("/cart#correction");
        else if (result.kind === "superseded" && result.latest) openReceipt(result.latest);
        else if (result.kind === "unsaved") {
          if (result.result.outcome === "accepted")
            setUnsaved({ id: result.id, accepted: result.result, progress: result.result.summary });
          else {
            setRejection(result.result);
            setMessage(
              "The restaurant rejected this attempt. Try Check order again to restore editing on this browser.",
            );
          }
        } else {
          setMessage(
            "We don’t know yet whether your order was accepted. Wait, check again or retry safely. Your saved basket is still pending.",
          );
        }
      } finally {
        active.current = false;
      }
    },
    [pending],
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
        <Button onClick={() => run(false)}>Check order and save confirmation</Button>
        <Live>{message}</Live>
      </>
    );

  return (
    <>
      <h1>Pending order</h1>
      {rejection && <CorrectionSummary correction={rejection.correction} recorded focus />}
      <Live>{message}</Live>
      <p>This reviewed basket is read-only until the restaurant’s decision is confirmed.</p>
      <MealLines
        lines={pending.basket.rows}
        total={pending.basket.totalCRC}
        totalLabel="Reviewed total"
      />
      <p>
        <strong>Check order</strong> looks up the recorded decision.
      </p>
      <p>
        <strong>Retry safely</strong> submits the same saved attempt. If it already has a decision,
        you’ll get that decision again.
      </p>
      <div className="actions">
        <Button onClick={() => run(false)}>Check order</Button>
        <Button className="secondary" onClick={() => run(true)}>
          Retry safely
        </Button>
        <a className="action-link" href="/">
          Browse the menu
        </a>
      </div>
    </>
  );
}
