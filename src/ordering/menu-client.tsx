"use client";
import { useState } from "react";

import { Button, Live } from "../components/ui/primitives.tsx";
import type { Dish } from "../restaurant/menu.ts";
import { editCart, setQuantity, validQuantity } from "./browser-state.ts";
import { OfflineShell } from "./offline-shell.ts";
import { useOrderingView } from "./use-ordering.ts";

export function MenuControls() {
  const { state, error } = useOrderingView();
  return (
    <>
      <OfflineShell />
      {error && (
        <p className="notice">This browser could not open your saved cart. Reload to try again.</p>
      )}
      {state?.pending && (
        <p className="notice">
          Your submitted basket is waiting for a result.{" "}
          <a className="action-link" href="/cart">
            Return to your pending order
          </a>
        </p>
      )}
      {state?.latestReceipt && (
        <p>
          <a className="action-link" href={`/confirmation?receipt=${state.latestReceipt}`}>
            View last confirmation
          </a>
        </p>
      )}
    </>
  );
}

export function AddDish({ dish }: { dish: Dish }) {
  const { state, error } = useOrderingView();
  const [message, setMessage] = useState("");
  const name = dish.name;
  const add = async () => {
    setMessage("");
    try {
      const updated = await editCart((rows) => {
        if (rows.some((row) => row.dishId === dish.id))
          return rows.map((row) => {
            if (row.dishId !== dish.id) return row;
            const next = setQuantity(
              { ...row, name, unitCRC: dish.unitCRC },
              String(row.quantity + 1),
            );
            if (!validQuantity(next))
              throw new Error("The quantity would exceed the supported amount.");
            return validQuantity(row) ? next : { ...next, raw: row.raw };
          });
        return [...rows, { dishId: dish.id, name, unitCRC: dish.unitCRC, quantity: 1, raw: "1" }];
      });
      setMessage(
        updated ? `${name} added to cart.` : "Resolve your pending order before editing the cart.",
      );
    } catch {
      setMessage("Could not save this dish. Try again.");
    }
  };
  return (
    <>
      <Button
        disabled={error || !state || Boolean(state.pending)}
        focusableWhenDisabled={Boolean(state) && !state?.pending}
        pendingAnnouncement=""
        onClick={add}
        aria-label={`Add ${name}`}
      >
        <span aria-hidden="true">+</span> Add
      </Button>
      <Live>{message}</Live>
    </>
  );
}
