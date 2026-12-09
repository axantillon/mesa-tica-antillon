import type { ReactNode } from "react";

import { HeaderCart, OrderingProvider } from "../../ordering/cart-access.tsx";

export default function GuestLayout({ children }: { children: ReactNode }) {
  return (
    <OrderingProvider>
      <header className="site-bar">
        <div className="site-bar-inner">
          <a className="brand action-link" href="/">
            Mesa Tica
          </a>
          <nav aria-label="Ordering">
            <a href="/">Menu</a>
            <HeaderCart />
          </nav>
        </div>
      </header>
      <main>{children}</main>
    </OrderingProvider>
  );
}
