"use client";

import { useEffect, useState } from "react";

import { MealLines } from "../ordering/meal-lines.tsx";
import { Progress, restaurantTime } from "./progress.tsx";
import { checking, followTracking } from "./refresh.ts";

export function TrackingPage() {
  const [view, setView] = useState(checking);
  useEffect(() => followTracking(setView), []);

  const { snapshot, freshness, announcement } = view;
  return (
    <>
      <h1>{snapshot ? `Order ${snapshot.pickupNumber}` : "Track your order"}</h1>
      {snapshot && <p>Order submitted {restaurantTime(snapshot.submittedAt)}</p>}
      <Progress snapshot={snapshot} freshness={freshness} announcement={announcement} />
      {snapshot && (
        <MealLines lines={snapshot.lines} total={snapshot.totalCRC} totalLabel="Order total" />
      )}
      <p>Anyone with this link can view this order. Keep it private.</p>
    </>
  );
}
