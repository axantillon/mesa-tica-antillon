"use client";

import { useLayoutEffect, useRef, useState } from "react";

import { Live } from "../components/ui/primitives.tsx";
import { localTime } from "./format.ts";
import { staffUrl } from "./navigation.ts";
import type { Target } from "./navigation.ts";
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
  const restored = useRef(false);
  const [focusMessage, setFocusMessage] = useState("");

  useLayoutEffect(() => {
    if (!snapshot) return;
    const ids = snapshot.rows.map((row) => row.id);
    const anchor = target.anchor;
    if (!restored.current && anchor) {
      restored.current = true;
      const best =
        links.current.get(anchor.row) ??
        anchor.nearby.map((id) => links.current.get(id)).find(Boolean);
      (best ?? filterControl.current)?.focus({ preventScroll: true });
      window.scrollTo(
        0,
        best ? window.scrollY + best.getBoundingClientRect().top - anchor.top : anchor.y,
      );
    }
    const gone = focused.current;
    if (gone && !ids.includes(gone) && document.activeElement === document.body) {
      const index = previous.current.indexOf(gone);
      const next =
        previous.current.slice(index + 1).find((id) => ids.includes(id)) ??
        previous.current
          .slice(0, index)
          .reverse()
          .find((id) => ids.includes(id));
      const fallback = next ? links.current.get(next) : filterControl.current;
      fallback?.focus({ preventScroll: true });
      setFocusMessage("The focused ticket left this filter.");
    }
    previous.current = ids;
  }, [snapshot, target.anchor]);

  return (
    <>
      <div className="staff-toolbar">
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
            if (isFilter(filter)) navigate({ filter });
          }}
        >
          {filters.map((filter) => (
            <option key={filter}>{filter}</option>
          ))}
        </select>
      </div>
      <Live>{focusMessage}</Live>
      {snapshot &&
        (snapshot.rows.length ? (
          <ul className="staff-queue" aria-label={`${snapshot.filter} orders`}>
            {snapshot.rows.map((row, index) => {
              const destination = { filter: target.filter, ticket: row.id };
              return (
                <li key={row.id}>
                  <a
                    className="staff-row"
                    href={staffUrl(destination)}
                    aria-label={`Order ${row.pickupNumber}, ${row.status}`}
                    ref={(element) => {
                      if (element) links.current.set(row.id, element);
                      else links.current.delete(row.id);
                    }}
                    onFocus={() => {
                      focused.current = row.id;
                      setFocusMessage("");
                    }}
                    onBlur={(event) => {
                      if (
                        event.relatedTarget instanceof HTMLElement &&
                        event.relatedTarget !== document.body
                      )
                        focused.current = undefined;
                    }}
                    onClick={(event) => {
                      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
                      event.preventDefault();
                      const ids = snapshot.rows.map((entry) => entry.id);
                      const anchor = {
                        row: row.id,
                        nearby: [...ids.slice(index + 1), ...ids.slice(0, index).reverse()],
                        y: window.scrollY,
                        top: event.currentTarget.getBoundingClientRect().top,
                      };
                      navigate({ ...destination, anchor }, anchor);
                    }}
                  >
                    <strong>Order {row.pickupNumber}</strong>
                    <span className="staff-status">{row.status}</span>
                    <time dateTime={row.submittedAt}>
                      {localTime(row.submittedAt)} (Costa Rica)
                    </time>
                    <span>
                      {row.lines.map((line) => `${line.quantity} × ${line.name}`).join(" · ")}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="panel">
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
