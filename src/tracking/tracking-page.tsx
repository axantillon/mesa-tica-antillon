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
      <h1 className="status-heading">
        {snapshot ? `Order ${snapshot.pickupNumber}` : "Track your order"}
      </h1>
      {snapshot && (
        <p className="status-meta status-date">
          Order submitted {restaurantTime(snapshot.submittedAt)}
        </p>
      )}
      <div className="order-layout status-layout">
        <Progress snapshot={snapshot} freshness={freshness} announcement={announcement} />
        {snapshot && (
          <MealLines
            title="Your meal"
            lines={snapshot.lines}
            total={snapshot.totalCRC}
            totalLabel="Order total"
          />
        )}
      </div>
      <p className="status-meta status-footer">
        Anyone with this link can view this order. Keep it private.
      </p>
    </>
  );
}
