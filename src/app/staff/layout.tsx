import type { Metadata } from "next";
import type { ReactNode } from "react";

import { StaffAccess } from "../../staff/access.tsx";

import "../../staff/staff.css";

export const metadata: Metadata = {
  title: "Mesa Tica · Staff",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="site-bar">
        <div className="site-bar-inner staff-site-bar">
          <span className="brand">Mesa Tica</span>
          <span>Staff workspace</span>
        </div>
      </header>
      <main className="staff-main">
        <StaffAccess />
        {children}
      </main>
    </>
  );
}
