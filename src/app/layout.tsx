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
      <body>{children}</body>
    </html>
  );
}
