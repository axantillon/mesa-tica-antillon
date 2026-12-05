"use client";
import { useEffect, useRef, useState } from "react";

import { Button, Live, QuantityField } from "../components/ui/primitives.tsx";
import type { Menu } from "../restaurant/menu.ts";
import { editCart, onReturn, setQuantity, validQuantity } from "./browser-state.ts";
import { CorrectionSummary } from "./correction.tsx";
import { currentSelection } from "./current-selection.ts";
import { crc, rowSubtotal, sumCRC } from "./money.ts";
import { PendingBasket } from "./pending-basket.tsx";
import { ServiceNotice } from "./service-notice.tsx";
import { useOrdering } from "./use-ordering.ts";

export function Cart({ initialMenu }: { initialMenu: Menu | null }) {
  const { state, error } = useOrdering();
  const [menu, setMenu] = useState(initialMenu);
  const [message, setMessage] = useState("");
  const removed = useRef<{ id: string; index: number }>(undefined);
  useEffect(() => {
    const target = removed.current;
    if (!target || !state || state.cart.some((row) => row.dishId === target.id)) return;
    removed.current = undefined;
    const next = state.cart[Math.min(target.index, state.cart.length - 1)];
    document.getElementById(next ? `remove-${next.dishId}` : "empty-menu-link")?.focus();
  }, [state]);
  useEffect(() => {
    let read = 0;
    const refresh = async () => {
      const active = ++read;
      const result = await fetch("/api/menu", { cache: "no-store" })
        .then((response) => (response.ok ? response.json() : null))
        .catch(() => null);
      if (active === read) setMenu(result);
    };
    const forget = onReturn(refresh);
    const timer = window.setInterval(refresh, 30_000);
    return () => {
      read++;
      clearInterval(timer);
      forget();
    };
  }, []);

  if (state?.pending) return <PendingBasket pending={state.pending} />;
  if (error)
    return (
      <>
        <h1>Your cart</h1>
        <p>Could not read your saved cart. Try reloading.</p>
      </>
    );
  if (!state)
    return (
      <>
        <h1>Your cart</h1>
        <p>Opening your cart…</p>
      </>
    );
  if (!state.cart.length)
    return (
      <>
        <h1>Your cart</h1>
        <p>Your cart is empty.</p>
        <a className="action-link" href="/" id="empty-menu-link">
          Back to the menu
        </a>
      </>
    );

  const { rows, issues, blocked } = currentSelection(state.cart, menu);
  const totals = rows.map((row) => {
    try {
      return rowSubtotal(row.quantity, row.unitCRC);
    } catch {
      return null;
    }
  });
  let total: number | null;
  try {
    total = totals.includes(null) ? null : sumCRC(totals as number[]);
  } catch {
    total = null;
  }
  const valid = total !== null && rows.every(validQuantity);
  const ready = valid && Boolean(menu?.service.open) && !blocked;
  return (
    <>
      <h1>Your cart</h1>
      {state.rejection && <CorrectionSummary correction={state.rejection.correction} recorded />}
      {!state.rejection && issues.length > 0 && (
        <CorrectionSummary correction={{ closed: false, issues }} recorded={false} />
      )}
      <ServiceNotice menu={menu} />
      <div className="panel">
        <ul className="lines cart-lines">
          {rows.map((row, index) => (
            <li key={row.dishId} id={`dish-${row.dishId}`} tabIndex={-1}>
              <div>
                <h2>{row.name}</h2>
                <p>{crc(row.unitCRC)} each</p>
                {issues
                  .find((issue) => issue.dishId === row.dishId)
                  ?.reasons.some((reason) => reason === "removed" || reason === "sold-out") && (
                  <p className="error">
                    Unavailable · Remove this dish or replace it from the menu.
                  </p>
                )}
              </div>
              <QuantityField
                label={`Quantity for ${row.name}`}
                value={row.raw}
                error={
                  validQuantity(row)
                    ? undefined
                    : `Enter a positive whole quantity for ${row.name}. Last valid quantity: ${row.quantity}.`
                }
                onChange={(raw) => {
                  editCart((saved) =>
                    saved.map((line) =>
                      line.dishId === row.dishId
                        ? setQuantity({ ...line, name: row.name, unitCRC: row.unitCRC }, raw)
                        : line,
                    ),
                  )
                    .then((updated) => {
                      if (!updated)
                        setMessage("The pending order must be resolved before editing.");
                    })
                    .catch(() => setMessage("Could not save the quantity. Try again."));
                }}
              />
              <div>
                <p>
                  Subtotal ·{" "}
                  <strong className="amount">
                    {totals[index] === null ? "Amount too large" : crc(totals[index])}
                  </strong>
                </p>
                <Button
                  className="secondary"
                  aria-label={`Remove ${row.name}`}
                  id={`remove-${row.dishId}`}
                  onClick={async () => {
                    removed.current = { id: row.dishId, index };
                    try {
                      if (
                        !(await editCart((saved) =>
                          saved.filter((line) => line.dishId !== row.dishId),
                        ))
                      ) {
                        removed.current = undefined;
                        setMessage("The pending order must be resolved before editing.");
                      }
                    } catch {
                      removed.current = undefined;
                      setMessage("Could not remove this dish. Try again.");
                    }
                  }}
                >
                  Remove
                </Button>
              </div>
            </li>
          ))}
        </ul>
        <div className="total" aria-live="polite" aria-atomic="true">
          <strong>Total including tax</strong>
          <strong>{total === null ? "Amount too large" : crc(total)}</strong>
        </div>
        <p>Pickup only. Pay at collection.</p>
      </div>
      <div className="actions">
        <a className="action-link" href="/">
          Back to the menu
        </a>
        <Button disabled={!ready} onClick={() => location.assign("/checkout")}>
          Review order
        </Button>
      </div>
      {!ready && (
        <p>
          {!valid
            ? "Correct the quantities before review."
            : blocked
              ? "Resolve the unavailable dishes before review."
              : "Review is available during service."}
        </p>
      )}
      <Live>{message}</Live>
    </>
  );
}
