import type { Metadata } from "next";
import type { ReactNode } from "react";

import { HeaderCart, OrderingProvider } from "../ordering/cart-access.tsx";

import "../components/ui/theme.css";

export const metadata: Metadata = {
  title: "Mesa Tica · Pickup ordering",
  description: "Order a meal for pickup from Mesa Tica.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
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
      </body>
    </html>
  );
}
