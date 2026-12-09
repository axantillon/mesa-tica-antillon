"use client";
import { Field, FieldControl, FieldDescription, FieldLabel } from "@ui-sdk/react/field";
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
      <p className="receipt-outcome" id="receipt-outcome">
        Order confirmed
      </p>
      <h1
        className="status-heading"
        id="receipt-heading"
        tabIndex={-1}
        ref={heading}
        aria-describedby="receipt-outcome"
      >
        Order {proof.pickupNumber}
      </h1>
      <p className="status-meta status-date">Accepted {restaurantTime(proof.submittedAt)}</p>
      <div className="order-layout status-layout">
        <div className="status-stack">
          <Progress
            snapshot={progress}
            freshness={freshness}
            announcement={announcement}
            confirmation
          />
          <section
            className="status-card tracking-link-card"
            aria-labelledby="tracking-link-heading"
          >
            <h2 id="tracking-link-heading">Private tracking</h2>
            {(unsaved || shellFailed) && (
              <output className="notice">Save this private link before leaving.</output>
            )}
            <div className="actions">
              <a className="button" href={accepted.trackingUrl} rel="noreferrer">
                View progress
              </a>
              <Button
                className="secondary"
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
              <Field className="manual-copy">
                <FieldLabel className="manual-label">Private tracking link</FieldLabel>
                <FieldControl
                  className="manual-link"
                  ref={input}
                  value={accepted.trackingUrl}
                  readOnly
                  onFocus={(event) => event.currentTarget.select()}
                />
                <FieldDescription className="status-meta">
                  Copy the selected link using your device’s copy command.
                </FieldDescription>
              </Field>
            )}
            <p className="status-meta">
              Save the link or bookmark the tracking page. Anyone with the link can view this order.
            </p>
          </section>
        </div>
        <MealLines
          title="Accepted meal"
          lines={proof.lines}
          total={proof.totalCRC}
          totalLabel="Order total"
        />
      </div>
      <a className="action-link status-footer" href="/">
        Back to the menu
      </a>
    </>
  );
}
