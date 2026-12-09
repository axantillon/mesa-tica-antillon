"use client";

import { useLayoutEffect, useRef, useState } from "react";

import { Live } from "../components/ui/primitives.tsx";
import { localTime } from "./format.ts";
import { staffUrl } from "./navigation.ts";
import type { Target } from "./navigation.ts";
import { LastChecked, TicketStatus } from "./presentation.tsx";
import { filters, isFilter } from "./types.ts";
import type { QueueSnapshot } from "./types.ts";

export function Queue({
  target,
  snapshot,
  navigate,
}: {
  target: Target;
  snapshot?: QueueSnapshot;
  navigate: (target: Target, leaving?: Target["anchor"]) => void;
}) {
  const filterControl = useRef<HTMLSelectElement>(null);
  const links = useRef(new Map<string, HTMLAnchorElement>());
  const previous = useRef<string[]>([]);
  const focused = useRef<string | undefined>(undefined);
  const restored = useRef<Target["anchor"]>(undefined);
  const [focusMessage, setFocusMessage] = useState("");
  const anchor = target.anchor;
  const openedTicketLeft =
    anchor && snapshot && !snapshot.rows.some((row) => row.id === anchor.row);
  const message =
    focusMessage || (openedTicketLeft ? "The ticket you opened left this filter." : "");

  useLayoutEffect(() => {
    if (!anchor) restored.current = undefined;
    if (!snapshot) {
      previous.current = [];
      return;
    }
    const ids = snapshot.rows.map((row) => row.id);
    if (anchor && restored.current !== anchor) {
      const original = links.current.get(anchor.row);
      const best = original ?? anchor.nearby.map((id) => links.current.get(id)).find(Boolean);
      restored.current = anchor;
      if (best) {
        best.focus({ preventScroll: true });
        window.scrollTo(0, window.scrollY + best.getBoundingClientRect().top - anchor.top);
      } else {
        filterControl.current?.focus();
      }
    }
    const gone = focused.current;
    if (gone && !ids.includes(gone) && document.activeElement === document.body) {
      focused.current = undefined;
      const index = previous.current.indexOf(gone);
      const next =
        previous.current.slice(index + 1).find((id) => ids.includes(id)) ??
        previous.current
          .slice(0, index)
          .reverse()
          .find((id) => ids.includes(id));
      const fallback = next ? links.current.get(next) : filterControl.current;
      fallback?.focus();
      setFocusMessage("The focused ticket left this filter.");
    }
    previous.current = ids;
  }, [anchor, snapshot]);

  return (
    <>
      <div className="staff-queue-tools">
        <div className="staff-filter">
          <label htmlFor="staff-filter">Queue filter</label>
          <select
            id="staff-filter"
            ref={filterControl}
            value={target.filter}
            onFocus={() => {
              focused.current = undefined;
            }}
            onChange={(event) => {
              const filter = event.currentTarget.value;
              if (isFilter(filter)) {
                setFocusMessage("");
                navigate({ filter });
              }
            }}
          >
            {filters.map((filter) => (
              <option key={filter}>{filter}</option>
            ))}
          </select>
        </div>
        {snapshot && <LastChecked at={snapshot.checkedAt} />}
      </div>
      <div className={message ? "staff-queue-feedback" : "visually-hidden"}>
        <Live>{message}</Live>
      </div>
      {snapshot &&
        (snapshot.rows.length ? (
          <ul className="staff-queue" aria-label={`${snapshot.filter} orders`}>
            {snapshot.rows.map((row, index) => {
              const destination = { filter: target.filter, ticket: row.id };
              const mealId = `staff-queue-meal-${row.id}`;
              return (
                <li key={row.id} className="staff-row staff-card">
                  <a
                    className="staff-row-link staff-row-number"
                    href={staffUrl(destination)}
                    aria-label={`Order ${row.pickupNumber}, ${row.status}`}
                    aria-describedby={mealId}
                    ref={(element) => {
                      if (element) links.current.set(row.id, element);
                      else links.current.delete(row.id);
                    }}
                    onFocus={() => {
                      focused.current = row.id;
                    }}
                    onBlur={(event) => {
                      if (
                        event.relatedTarget instanceof HTMLElement &&
                        event.relatedTarget !== document.body
                      ) {
                        focused.current = undefined;
                      }
                    }}
                    onClick={(event) => {
                      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
                      event.preventDefault();
                      const ids = snapshot.rows.map((entry) => entry.id);
                      const leaving = {
                        row: row.id,
                        nearby: [...ids.slice(index + 1), ...ids.slice(0, index).reverse()],
                        top: event.currentTarget.getBoundingClientRect().top,
                      };
                      navigate({ ...destination, anchor: leaving }, leaving);
                    }}
                  >
                    Order {row.pickupNumber}
                  </a>
                  <TicketStatus status={row.status} />
                  <span id={mealId} className="staff-row-meal">
                    {row.lines.map((line, position) => (
                      <span key={position}>
                        {position > 0 && <span className="visually-hidden">, </span>}
                        <strong className="staff-quantity">{line.quantity} ×</strong> {line.name}
                      </span>
                    ))}
                  </span>
                  <time className="staff-row-time muted" dateTime={row.submittedAt}>
                    {localTime(row.submittedAt)} (Costa Rica)
                  </time>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="staff-card staff-state">
            {snapshot.filter === "Active"
              ? "No active orders."
              : snapshot.filter === "All"
                ? "No orders in All."
                : `No orders match the ${snapshot.filter} filter.`}
          </p>
        ))}
    </>
  );
}
