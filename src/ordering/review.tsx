"use client";
import { useState } from "react";

import { Button, Live } from "../components/ui/primitives.tsx";
import type { Menu } from "../restaurant/menu.ts";
import { buildBasket, saveAttempt } from "./browser-state.ts";
import type { Receipt } from "./browser-state.ts";
import { CorrectionSummary } from "./correction.tsx";
import { currentSelection } from "./current-selection.ts";
import { MealLineList } from "./meal-lines.tsx";
import { crc } from "./money.ts";
import { PendingBasket } from "./pending-basket.tsx";
import { openReceipt, ReceiptView } from "./receipt.tsx";
import { ServiceNotice } from "./service-notice.tsx";
import { resolveAttempt } from "./submit-attempt.ts";
import type { Basket, Rejected } from "./types.ts";
import { useOrderingView } from "./use-ordering.ts";

export function Review({ menu }: { menu: Menu | null }) {
  const { state, error, initialRevision } = useOrderingView();
  const [placing, setPlacing] = useState(false);
  const [message, setMessage] = useState("");
  const [unsaved, setUnsaved] = useState<Receipt>();
  const [rejected, setRejected] = useState<Rejected>();

  if (unsaved)
    return (
      <>
        <ReceiptView receipt={unsaved} unsaved />
        <a className="action-link" href="/cart">
          Recover and save this confirmation
        </a>
      </>
    );
  if (state?.pending && !placing && !rejected) return <PendingBasket pending={state.pending} />;
  if (error)
    return (
      <>
        <h1>Review your order</h1>
        <p>Could not open your saved cart. Nothing was sent.</p>
        <a href="/cart">Back to the cart</a>
      </>
    );
  if (!state)
    return (
      <>
        <h1>Review your order</h1>
        <p>Opening your cart…</p>
      </>
    );

  const { rows, issues, blocked } = currentSelection(state.cart, menu);
  const changed = initialRevision !== undefined && initialRevision !== state.revision;
  let basket: Basket | null = null;
  try {
    basket = buildBasket(rows);
  } catch {
    /* Invalid or empty rows stay editable in the cart. */
  }
  const ready = Boolean(basket && menu?.service.open && !blocked && !changed);
  const place = async () => {
    if (!ready || !basket || initialRevision === undefined) return;
    setPlacing(true);
    try {
      let saved: Awaited<ReturnType<typeof saveAttempt>>;
      try {
        saved = await saveAttempt(initialRevision, basket);
      } catch {
        setMessage(
          "Your order was not sent. This browser could not save the attempt. Try again or edit the cart.",
        );
        return;
      }
      if (saved.kind === "changed") {
        setMessage("Your cart changed in another tab. Review the changed selection to continue.");
        return;
      }
      if (saved.kind === "pending") return;
      setMessage("Placing your order…");
      const result = await resolveAttempt(saved.pending, true);
      if (result.kind === "accepted") openReceipt(result.id);
      if (result.kind === "rejected") location.assign("/cart#correction");
      if (result.kind === "superseded" && result.latest) openReceipt(result.latest);
      if (result.kind === "unsaved") {
        if (result.result.outcome === "accepted")
          setUnsaved({ id: result.id, accepted: result.result, progress: result.result.summary });
        else {
          setRejected(result.result);
          setMessage(
            "The decision is confirmed. Check order again to restore editing on this browser.",
          );
        }
      }
    } finally {
      setPlacing(false);
    }
  };

  return (
    <>
      <h1>Review your order</h1>
      {rejected ? (
        <CorrectionSummary correction={rejected.correction} recorded focus />
      ) : (
        issues.length > 0 && (
          <CorrectionSummary correction={{ issues, closed: false }} recorded={false} />
        )
      )}
      {!menu?.service.open && <ServiceNotice menu={menu} />}
      {changed && (
        <p className="notice">Your cart changed. Return to the cart for a fresh review.</p>
      )}
      <div className="order-layout">
        <section className="review-meal" aria-labelledby="review-meal-title">
          <h2 id="review-meal-title">Your pickup</h2>
          {basket ? (
            <MealLineList lines={basket.rows} />
          ) : (
            <p>Choose an available meal and correct any quantities before placing an order.</p>
          )}
        </section>
        <section className="order-summary" aria-label="Payment and placement">
          {basket && (
            <div className="total">
              <strong>Due at pickup</strong>
              <strong className="amount">{crc(basket.totalCRC)}</strong>
            </div>
          )}
          <p className="summary-terms">Pay at pickup</p>
          <p className="summary-note">Taxes included</p>
          <Live>{message}</Live>
          {rejected ? (
            <a className="action-link" href="/cart">
              Return to the pending order
            </a>
          ) : (
            <>
              <Button disabled={!ready} pendingAnnouncement="" onClick={place}>
                Place order
              </Button>
              <a className="action-link" href="/cart">
                Back to the cart
              </a>
            </>
          )}
        </section>
      </div>
    </>
  );
}
