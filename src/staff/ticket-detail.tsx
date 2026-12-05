"use client";

import { useEffect, useRef, useState } from "react";

import { Button } from "../components/ui/primitives.tsx";
import { crc } from "../ordering/money.ts";
import { CancelDialog } from "./cancel-dialog.tsx";
import { actionLabel, choose } from "./change-action.ts";
import type { Choice } from "./change-action.ts";
import type { StaffView } from "./current-view.ts";
import { localTime } from "./format.ts";
import { staffUrl } from "./navigation.ts";
import type { Target } from "./navigation.ts";
import type { StaffDetail } from "./types.ts";

export function QueueReturn({ target, view }: { target: Target; view: StaffView }) {
  const queue = { filter: target.filter, anchor: target.anchor };
  return (
    <a
      className="action-link"
      href={staffUrl(queue)}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
        event.preventDefault();
        view.navigate(queue);
      }}
    >
      Back to {target.filter} queue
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
  const { sending, recovery } = view.state();
  const canCancel = detail.allowedActions.includes("Cancelled");

  if (!canCancel && (choice || draft.text)) {
    setChoice(undefined);
    setDraft({ text: "", durable: true });
  }
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!canCancel && document.activeElement === document.body)
      heading.current?.focus({ preventScroll: true });
  }, [canCancel]);

  const close = () => {
    setChoice(undefined);
    requestAnimationFrame(() => {
      if (cancel.current && !cancel.current.disabled) cancel.current.focus();
      else heading.current?.focus();
    });
  };

  return (
    <>
      <section className="panel" aria-labelledby="staff-ticket-title">
        <div className="staff-ticket-heading">
          <h1 id="staff-ticket-title" tabIndex={-1} ref={heading}>
            Order {detail.pickupNumber}
          </h1>
          <p className="staff-status" aria-label="Current ticket status">
            {detail.status}
          </p>
        </div>
        <p>
          Submitted{" "}
          <time dateTime={detail.submittedAt}>{localTime(detail.submittedAt)} (Costa Rica)</time>
        </p>
        <h2>Accepted meal</h2>
        <ul className="staff-meal">
          {detail.lines.map((line, index) => (
            <li key={index}>
              <strong>
                {line.quantity} × {line.name}
              </strong>
              <span>{crc(line.unitCRC)} each</span>
              <span>{crc(line.subtotalCRC)}</span>
            </li>
          ))}
        </ul>
        <p className="staff-total">
          Total <strong>{crc(detail.totalCRC)}</strong>
        </p>
        {detail.cancellationReason !== undefined && (
          <div>
            <h2>Reason shared with the guest</h2>
            <p className="staff-reason">{detail.cancellationReason}</p>
          </div>
        )}
        {detail.status === "Ready" && !stale && !recovery && (
          <p>
            Match the pickup number and meal quantities. Mark Collected records the completed
            handoff.
          </p>
        )}
        {stale && !recovery && (
          <p>
            Check the current ticket before changing it. Hold the meal if handoff is still pending.
          </p>
        )}
        {recovery && (
          <div className="staff-recovery">
            <p>{recovery.message}</p>
            <Button type="button" className="secondary" onClick={() => void view.read(true)}>
              Check ticket and history
            </Button>
          </div>
        )}
        {sending && <p>Recording change…</p>}
        <div className="staff-toolbar">
          {detail.allowedActions.map((target) => (
            <Button
              key={target}
              ref={target === "Cancelled" ? cancel : undefined}
              type="button"
              className={target === "Cancelled" ? "secondary" : undefined}
              disabled={stale || sending || Boolean(recovery && !recovery.resolved)}
              onClick={() => {
                const selected = choose(detail, target);
                if (target === "Cancelled") {
                  setDraft(view.drafts.read(detail.employeeId, detail.id));
                  setChoice(selected);
                } else void view.submit(selected);
              }}
            >
              {actionLabel(target)} for order {detail.pickupNumber}
            </Button>
          ))}
        </div>
      </section>
      <section className="panel staff-history" aria-labelledby="staff-history-title">
        <h2 id="staff-history-title">Ticket history</h2>
        <ol>
          {detail.history.map((event) => (
            <li key={event.revision}>
              <strong>
                {event.source === "checkout"
                  ? "Received at checkout"
                  : `${event.status} · ${event.employeeName}`}
              </strong>
              {" · "}
              <time dateTime={event.occurredAt}>{localTime(event.occurredAt)} (Costa Rica)</time>
            </li>
          ))}
        </ol>
      </section>
      {choice && canCancel && (
        <CancelDialog
          choice={choice}
          text={draft.text}
          durable={draft.durable}
          stale={stale || sending}
          check={() => {
            void view.read(true);
          }}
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
