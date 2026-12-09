"use client";

import { useEffect, useRef, useState } from "react";

import { Button, Live } from "../components/ui/primitives.tsx";
import { crc } from "../ordering/money.ts";
import { CancelDialog } from "./cancel-dialog.tsx";
import { actionLabel, choose } from "./change-action.ts";
import type { Choice } from "./change-action.ts";
import type { StaffView } from "./current-view.ts";
import { localTime } from "./format.ts";
import { staffUrl } from "./navigation.ts";
import type { Target } from "./navigation.ts";
import { LastChecked, TicketStatus } from "./presentation.tsx";
import type { StaffDetail } from "./types.ts";

export function QueueReturn({ target, view }: { target: Target; view: StaffView }) {
  const queue = { filter: target.filter, anchor: target.anchor };
  return (
    <a
      className="action-link staff-back"
      href={staffUrl(queue)}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
        event.preventDefault();
        view.navigate(queue);
      }}
    >
      <span aria-hidden="true">←</span> Back to {target.filter} queue
    </a>
  );
}

export function TicketDetail({
  detail,
  view,
  stale,
}: {
  detail: StaffDetail;
  view: StaffView;
  stale: boolean;
}) {
  const [choice, setChoice] = useState<Choice>();
  const [draft, setDraft] = useState({ text: "", durable: true });
  const cancel = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const shownStatus = useRef<StaffDetail["status"] | undefined>(undefined);
  const { sending, recovery } = view.state();
  const advance = detail.allowedActions.find((target) => target !== "Cancelled");
  const canCancel = detail.allowedActions.includes("Cancelled");
  const disabled = stale || sending || Boolean(recovery && !recovery.resolved);

  if (!canCancel && (choice || draft.text)) {
    setChoice(undefined);
    setDraft({ text: "", durable: true });
  }
  useEffect(() => {
    const opening = shownStatus.current === undefined;
    const changed = shownStatus.current !== detail.status;
    shownStatus.current = detail.status;
    if (opening) window.scrollTo(0, 0);
    if (opening || (changed && document.activeElement === document.body)) {
      heading.current?.focus({ preventScroll: true });
    }
  }, [detail.status]);

  const close = () => {
    setChoice(undefined);
    requestAnimationFrame(() => {
      if (cancel.current && !cancel.current.disabled) cancel.current.focus();
      else heading.current?.focus();
    });
  };

  return (
    <>
      <div className="staff-ticket-heading">
        <h1 id="staff-ticket-title" tabIndex={-1} ref={heading}>
          Order {detail.pickupNumber}
        </h1>
        <div className="staff-ticket-status">
          {stale && (
            <span className="muted" aria-hidden="true">
              Last known
            </span>
          )}
          <TicketStatus
            status={detail.status}
            label={stale ? "Last known ticket status" : "Current ticket status"}
          />
        </div>
      </div>
      <div className="staff-ticket-grid">
        <section className="staff-card staff-ticket-meal" aria-labelledby="staff-meal-title">
          <h2 id="staff-meal-title">Accepted meal</h2>
          <ul className="staff-meal">
            {detail.lines.map((line, index) => (
              <li key={index}>
                <strong className="staff-meal-line">
                  <span className="staff-quantity">{line.quantity} ×</span> {line.name}
                </strong>
                <span className="muted staff-unit">{crc(line.unitCRC)} each</span>
                <span className="staff-price">{crc(line.subtotalCRC)}</span>
              </li>
            ))}
          </ul>
          <p className="staff-total">
            Total <strong>{crc(detail.totalCRC)}</strong>
          </p>
        </section>
        {(advance || canCancel || recovery || detail.cancellationReason !== undefined) && (
          <section
            className="staff-card staff-ticket-actions"
            aria-labelledby="staff-actions-title"
          >
            <h2 id="staff-actions-title">
              {detail.cancellationReason === undefined ? "Fulfillment" : "Cancellation"}
            </h2>
            {detail.cancellationReason !== undefined && (
              <>
                <p className="muted">Reason shared with the guest</p>
                <p className="staff-reason">{detail.cancellationReason}</p>
              </>
            )}
            {stale && !recovery && (
              <p>
                Check the current ticket before changing it. Hold the meal if handoff is still
                pending.
              </p>
            )}
            <div
              className={recovery ? "staff-recovery" : "visually-hidden"}
              data-resolved={recovery?.resolved}
            >
              <Live>{recovery?.message}</Live>
              {recovery && (
                <Button type="button" className="secondary" onClick={() => void view.read(true)}>
                  Check ticket and history
                </Button>
              )}
            </div>
            {detail.status === "Ready" && !stale && !recovery && (
              <p>
                Match the guest’s pickup number and meal quantities. Mark Collected after handoff.
              </p>
            )}
            <Live>{sending ? "Recording change…" : ""}</Live>
            {advance && (
              <Button
                type="button"
                className="staff-advance"
                disabled={disabled}
                onClick={() => void view.submit(choose(detail, advance))}
              >
                {actionLabel(advance)} for order {detail.pickupNumber}
              </Button>
            )}
            {canCancel && (
              <div className="staff-cancel">
                <Button
                  ref={cancel}
                  type="button"
                  className="secondary staff-danger"
                  disabled={disabled}
                  onClick={() => {
                    setDraft(view.drafts.read(detail.employeeId, detail.id));
                    setChoice(choose(detail, "Cancelled"));
                  }}
                >
                  Cancel order {detail.pickupNumber}
                </Button>
              </div>
            )}
          </section>
        )}
      </div>
      <section className="staff-card staff-history" aria-labelledby="staff-history-title">
        <div className="staff-history-heading">
          <h2 id="staff-history-title">Ticket history</h2>
          <LastChecked at={detail.checkedAt} />
        </div>
        <ol reversed>
          {[...detail.history].reverse().map((event) => (
            <li key={event.revision}>
              <strong>
                {event.source === "checkout"
                  ? "Received at checkout"
                  : `${event.status} · ${event.employeeName}`}
              </strong>
              <time className="muted" dateTime={event.occurredAt}>
                {localTime(event.occurredAt)} (Costa Rica)
              </time>
            </li>
          ))}
        </ol>
      </section>
      {choice && canCancel && (
        <CancelDialog
          choice={choice}
          text={draft.text}
          durable={draft.durable}
          stale={disabled}
          check={() => void view.read(true)}
          onInput={(text) =>
            setDraft({ text, durable: view.drafts.write(detail.employeeId, detail.id, text) })
          }
          dismiss={close}
          confirm={(text) => {
            close();
            void view.submit(choice, text);
          }}
        />
      )}
    </>
  );
}
