"use client";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { OrderingContext, useOrdering, useOrderingView } from "./use-ordering.ts";

export function OrderingProvider({ children }: { children: ReactNode }) {
  const ordering = useOrdering();
  return <OrderingContext.Provider value={ordering}>{children}</OrderingContext.Provider>;
}

function CartLink({ dock = false }: { dock?: boolean }) {
  const { state, error } = useOrderingView();
  const pending = Boolean(state?.pending) && !error;
  const count =
    state && !pending && !error
      ? state.cart.reduce((sum, row) => sum + BigInt(row.quantity), 0n)
      : undefined;
  const label = pending ? "Pending order" : dock ? "View cart" : "Cart";
  return (
    <a
      className={dock ? "button cart-dock-link" : "header-cart"}
      id={dock ? undefined : "header-cart"}
      href="/cart"
    >
      {label}{" "}
      {!pending && (
        <span className="cart-badge">
          {count === undefined ? (
            error ? (
              "Unavailable"
            ) : (
              "Loading…"
            )
          ) : (
            <>
              {count.toLocaleString("en-US")}
              <span className="visually-hidden">{count === 1n ? " item" : " items"}</span>
            </>
          )}
        </span>
      )}
    </a>
  );
}

export function HeaderCart() {
  return <CartLink />;
}

export function MenuCartDock() {
  const dock = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const header = document.getElementById("header-cart");
    if (!header) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(!entry.isIntersecting));
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = dock.current;
    if (!element || !visible) return;
    const root = document.documentElement;
    const reserve = () =>
      root.style.setProperty("--cart-dock-space", `${element.offsetHeight + 8}px`);
    reserve();
    const resize = new ResizeObserver(reserve);
    resize.observe(element);
    const revealFocus = (event: FocusEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        !element.contains(target) &&
        target.getBoundingClientRect().bottom + 6 > element.getBoundingClientRect().top
      ) {
        target.scrollIntoView({ block: "nearest" });
      }
    };
    document.addEventListener("focusin", revealFocus);
    return () => {
      resize.disconnect();
      document.removeEventListener("focusin", revealFocus);
      root.style.removeProperty("--cart-dock-space");
    };
  }, [visible]);

  return (
    <div className="menu-cart-dock" data-visible={visible} ref={dock}>
      <CartLink dock />
    </div>
  );
}
