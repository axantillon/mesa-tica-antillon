"use client";
import { useEffect, useState } from "react";

import { readState } from "./browser-state.ts";
import type { Receipt } from "./browser-state.ts";
import { ReceiptView } from "./receipt.tsx";

export function Confirmation({ offline = false }: { offline?: boolean }) {
  const [entry, setEntry] = useState<{ receipt: Receipt; initiallyCurrent: boolean } | null>();
  useEffect(() => {
    let active = true;
    readState()
      .then((state) => {
        const id = new URLSearchParams(location.search).get("receipt");
        if (!active) return;
        const receipt = id && state.receipts[id];
        let initiallyCurrent = false;
        try {
          initiallyCurrent = Boolean(receipt && sessionStorage.getItem("mesa-new-receipt") === id);
          if (initiallyCurrent) sessionStorage.removeItem("mesa-new-receipt");
        } catch {
          /* A saved receipt remains available. */
        }
        setEntry(receipt ? { receipt, initiallyCurrent } : null);
      })
      .catch(() => {
        if (active) setEntry(null);
      });
    return () => {
      active = false;
    };
  }, []);
  if (entry) return <ReceiptView {...entry} offline={offline} />;
  return (
    <>
      <h1>Order confirmation</h1>
      {entry === undefined ? (
        <p>Opening your saved confirmation…</p>
      ) : (
        <>
          <p>
            This confirmation is unavailable in this browser. Open your saved private link or return
            to your ordering data.
          </p>
          <a className="action-link" href="/cart">
            Back to the cart
          </a>
        </>
      )}
    </>
  );
}
