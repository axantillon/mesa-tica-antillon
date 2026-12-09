"use client";
import { createContext, useContext, useEffect, useState } from "react";

import { onStateChange, readState } from "./browser-state.ts";
import type { OrderingState } from "./browser-state.ts";

export function useOrdering() {
  const [state, setState] = useState<OrderingState>();
  const [initialRevision, setInitialRevision] = useState<number>();
  const [error, setError] = useState(false);
  useEffect(() => {
    let read = 0;
    const refresh = async () => {
      const version = ++read;
      try {
        const next = await readState();
        if (version === read) {
          setState(next);
          setInitialRevision((revision) => revision ?? next.revision);
          setError(false);
        }
      } catch {
        if (version === read) setError(true);
      }
    };
    const forget = onStateChange(refresh);
    refresh();
    return () => {
      read++;
      forget();
    };
  }, []);
  return { state, error, initialRevision };
}

export const OrderingContext = createContext<ReturnType<typeof useOrdering> | null>(null);

export function useOrderingView() {
  const ordering = useContext(OrderingContext);
  if (!ordering) throw new Error("The ordering view needs an OrderingProvider.");
  return ordering;
}
