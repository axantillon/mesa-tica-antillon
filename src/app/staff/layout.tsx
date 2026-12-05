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
      <StaffAccess />
      {children}
    </>
  );
}
