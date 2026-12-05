"use client";
import { useEffect, useRef, useState } from "react";

import { Button, Live } from "../components/ui/primitives.tsx";
import { Progress, progressAnnouncement, restaurantTime } from "../tracking/progress.tsx";
import type { Freshness } from "../tracking/progress.tsx";
import { checkDeadline } from "../tracking/read-snapshot.ts";
import type { TrackingResult } from "../tracking/read-snapshot.ts";
import { onReturn, rememberProgress } from "./browser-state.ts";
import type { Receipt } from "./browser-state.ts";
import { readProgress } from "./confirmation-return.ts";
import { MealLines } from "./meal-lines.tsx";
import { shellAvailable } from "./offline-shell.ts";
import type { GuestSummary } from "./types.ts";

export function openReceipt(id: string) {
  try {
    sessionStorage.setItem("mesa-new-receipt", id);
  } catch {
    /* The saved receipt is still reachable. */
  }
  location.assign(`/confirmation?receipt=${encodeURIComponent(id)}#receipt-heading`);
}

export function ReceiptView({
  receipt,
  unsaved = false,
  offline = false,
  initiallyCurrent = false,
}: {
  receipt: Receipt;
  unsaved?: boolean;
  offline?: boolean;
  initiallyCurrent?: boolean;
}) {
  const { accepted } = receipt;
  const proof = accepted.summary;
  const [progress, setProgress] = useState<GuestSummary | null>(receipt.progress);
  const [freshness, setFreshness] = useState<Freshness>(
    unsaved || initiallyCurrent ? "current" : "checking",
  );
  const [announcement, setAnnouncement] = useState("");
  const [copy, setCopy] = useState<"copied" | "manual">();
  const [shellFailed, setShellFailed] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const last = useRef(receipt.progress);

  useEffect(() => {
    if (unsaved || location.hash === "#receipt-heading") heading.current?.focus();
    if (!offline) shellAvailable().then((ok) => setShellFailed(!ok));
  }, [unsaved, offline]);

  useEffect(() => {
    if (copy === "manual") {
      input.current?.focus();
      input.current?.select();
    }
  }, [copy]);

  useEffect(() => {
    if (unsaved) return;
    let active: { controller: AbortController; timer: ReturnType<typeof setTimeout> } | undefined;
    const retire = () => {
      const previous = active;
      active = undefined;
      if (previous) {
        clearTimeout(previous.timer);
        previous.controller.abort();
      }
    };
    const refresh = () => {
      retire();
      const controller = new AbortController();
      const settle = (result: TrackingResult) => {
        if (active?.controller !== controller) return;
        retire();
        if (
          result.kind === "current" &&
          (!last.current?.checkedAt ||
            Date.parse(result.summary.checkedAt) >= Date.parse(last.current.checkedAt))
        ) {
          last.current = result.summary;
          setProgress(result.summary);
          setFreshness("current");
          setAnnouncement(progressAnnouncement(result.summary, false));
          rememberProgress(receipt, result.summary).catch(() => setShellFailed(true));
        } else if (result.kind === "invalid") {
          last.current = null;
          setProgress(null);
          setFreshness("invalid");
          setAnnouncement(
            "The saved link cannot verify current order progress. The accepted meal is still available.",
          );
          rememberProgress(receipt, null).catch(() => setShellFailed(true));
        } else {
          setFreshness("last-known");
          setAnnouncement(
            last.current
              ? `Order updates are unavailable. ${progressAnnouncement(last.current, true)}`
              : "Order updates are unavailable. The accepted meal is still available.",
          );
        }
      };
      const timer = setTimeout(() => settle({ kind: "unavailable" }), checkDeadline);
      active = { controller, timer };
      readProgress(receipt, controller.signal).then(settle);
    };
    const forget = onReturn(() => {
      setFreshness((previous) => (previous === "current" ? "checking" : previous));
      refresh();
    });
    window.addEventListener("pagehide", retire);
    // A new receipt already contains the committed checkout projection.
    if (!initiallyCurrent) refresh();
    return () => {
      retire();
      forget();
      window.removeEventListener("pagehide", retire);
    };
  }, [receipt, unsaved, initiallyCurrent]);

  return (
    <>
      <h1 id="receipt-heading" tabIndex={-1} ref={heading}>
        Order {proof.pickupNumber}
      </h1>
      <p>Accepted {restaurantTime(proof.submittedAt)}</p>
      <p>
        Your accepted items and prices are fixed. This number identifies your meal at the counter.
      </p>
      <MealLines lines={proof.lines} total={proof.totalCRC} totalLabel="Order total" />
      <Progress
        snapshot={progress}
        freshness={freshness}
        announcement={announcement}
        confirmation
      />
      {(unsaved || shellFailed) && (
        <output className="notice">Save this private link before leaving.</output>
      )}
      <div className="actions">
        <a className="action-link" href={accepted.trackingUrl} rel="noreferrer">
          View progress
        </a>
        <Button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(accepted.trackingUrl);
              setCopy("copied");
            } catch {
              if (copy === "manual") {
                input.current?.focus();
                input.current?.select();
              }
              setCopy("manual");
            }
          }}
        >
          Copy tracking link
        </Button>
      </div>
      <Live>
        {copy === "copied"
          ? "Link copied"
          : copy === "manual"
            ? "Copy the full link manually."
            : ""}
      </Live>
      {copy === "manual" && (
        <div>
          <label className="manual-label" htmlFor="manual-tracking-link">
            Private tracking link
          </label>
          <input
            className="manual-link"
            id="manual-tracking-link"
            ref={input}
            value={accepted.trackingUrl}
            readOnly
            onFocus={(event) => event.currentTarget.select()}
          />
          <p>Copy the selected link using your device’s copy command.</p>
        </div>
      )}
      <p>
        Bookmark or save the full link. Anyone with this link can view this order. Keep it private.
      </p>
      {progress && ["Received", "Preparing", "Ready"].includes(progress.status) && (
        <p>Staff can update fulfillment or cancel an eligible order.</p>
      )}
      <a className="action-link" href="/">
        Back to the menu
      </a>
    </>
  );
}
