import type { Metadata } from "next";
import type { ReactNode } from "react";

import "../components/ui/theme.css";

export const metadata: Metadata = {
  title: "Mesa Tica · Pickup ordering",
  description: "Order a meal for pickup from Mesa Tica.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="site-bar">
          <div className="site-bar-inner">
            <a className="brand action-link" href="/">
              Mesa Tica
            </a>
            <nav aria-label="Ordering">
              <a href="/">Menu</a>
              <a href="/cart">Cart</a>
            </nav>
          </div>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
