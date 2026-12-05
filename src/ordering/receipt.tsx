"use client";
import { useEffect, useRef, useState } from "react";

import { Button, Live } from "../components/ui/primitives.tsx";
import { onReturn, rememberProgress } from "./browser-state.ts";
import type { Receipt } from "./browser-state.ts";
import { readProgress } from "./confirmation-return.ts";
import { MealLines } from "./meal-lines.tsx";
import { shellAvailable } from "./offline-shell.ts";
import type { GuestSummary } from "./types.ts";

const localDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Costa_Rica",
  dateStyle: "medium",
  timeStyle: "short",
});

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
  const [freshness, setFreshness] = useState<"checking" | "current" | "last-known" | "invalid">(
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
    let version = 0;
    const refresh = async (first = false) => {
      const reading = ++version;
      if (!first) setFreshness("checking");
      const result = await readProgress(receipt);
      if (reading !== version) return;
      if (
        result.kind === "current" &&
        (!last.current?.checkedAt ||
          Date.parse(result.summary.checkedAt ?? "") >= Date.parse(last.current.checkedAt))
      ) {
        last.current = result.summary;
        setProgress(result.summary);
        setFreshness("current");
        setAnnouncement(`Current status: ${result.summary.status}. ${result.summary.guidance}`);
        rememberProgress(receipt, result.summary).catch(() => setShellFailed(true));
      } else if (result.kind === "invalid") {
        last.current = null;
        setProgress(null);
        setFreshness("invalid");
        setAnnouncement(
          "The saved link cannot verify current order progress. The accepted meal is still available.",
        );
        rememberProgress(receipt, null).catch(() => setShellFailed(true));
      } else if (!(first && result.kind === "unavailable")) {
        setFreshness("last-known");
        setAnnouncement(
          last.current
            ? `Order updates are unavailable. Last known status: ${last.current.status}. These instructions were last known: ${last.current.guidance}`
            : "Order updates are unavailable. The accepted meal is still available.",
        );
      }
    };
    const forget = onReturn(() => refresh());
    // A new receipt already contains the committed checkout projection.
    if (!initiallyCurrent) refresh();
    return () => {
      version++;
      forget();
    };
  }, [receipt, unsaved, initiallyCurrent]);

  const stale = freshness === "last-known" || freshness === "checking";
  return (
    <>
      <h1 id="receipt-heading" tabIndex={-1} ref={heading}>
        Order {proof.pickupNumber}
      </h1>
      <p>Accepted {localDate.format(new Date(proof.submittedAt))} (Costa Rica)</p>
      <p>
        Your accepted items and prices are fixed. This number identifies your meal at the counter.
      </p>
      <MealLines lines={proof.lines} total={proof.totalCRC} totalLabel="Order total" />
      <section className="panel" aria-labelledby="progress-heading">
        <h2 id="progress-heading">Order progress</h2>
        {freshness === "checking" && <p>Checking for current progress…</p>}
        {freshness === "last-known" && <p className="notice">Order updates are unavailable.</p>}
        {freshness === "invalid" && (
          <p className="notice">
            The saved link cannot verify this order’s current progress. Check the full saved link.
          </p>
        )}
        {progress && (
          <>
            <p className="status-word">
              {stale ? "Last known status · " : ""}
              {progress.status}
            </p>
            {progress.checkedAt && (
              <p>Last checked {localDate.format(new Date(progress.checkedAt))} (Costa Rica)</p>
            )}
            <p>
              {stale ? "Last-known instructions · " : ""}
              {progress.guidance}
            </p>
            {progress.cancellationReason && <p>Reason · {progress.cancellationReason}</p>}
            {progress.demoContact && (
              <p>
                {progress.demoContact.label} · {progress.demoContact.address}
              </p>
            )}
          </>
        )}
        <Live>{announcement}</Live>
      </section>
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
