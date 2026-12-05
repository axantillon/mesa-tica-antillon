"use client";

import { useEffect, useRef, useState } from "react";

import { Button, Live } from "../components/ui/primitives.tsx";
import type { Choice } from "./change-action.ts";

export function CancelDialog({
  choice,
  text,
  durable,
  stale,
  onInput,
  check,
  dismiss,
  confirm,
}: {
  choice: Choice;
  text: string;
  durable: boolean;
  stale: boolean;
  onInput: (text: string) => void;
  check: () => void;
  dismiss: () => void;
  confirm: (text: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    input.current?.focus();
    return () => {
      element.close();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className="staff-dialog panel"
      aria-labelledby="cancel-title"
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
    >
      <h2 id="cancel-title">Cancel order {choice.pickupNumber}</h2>
      <p>
        The guest will see your reason. Describe the fulfillment problem and leave out personal
        details.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!text.trim()) {
            setError("Enter a reason for the guest.");
            input.current?.focus();
          } else if (!stale) confirm(text);
        }}
      >
        <label className="staff-field">
          Reason for the guest
          <textarea
            ref={input}
            rows={4}
            value={text}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "reason-error" : undefined}
            onChange={(event) => {
              onInput(event.currentTarget.value);
              if (error) setError("");
            }}
          />
        </label>
        <div id="reason-error">
          <Live>{error}</Live>
        </div>
        {!durable && (
          <Live>
            This browser can keep your draft only while this staff view is open and authorized.
          </Live>
        )}
        {stale && (
          <Live>
            Ticket information is out of date. Wait for a current check before confirming.
          </Live>
        )}
        <div className="staff-toolbar">
          {stale && (
            <Button type="button" className="secondary" onClick={check}>
              Check current ticket
            </Button>
          )}
          <Button type="submit" disabled={stale}>
            Confirm cancellation for order {choice.pickupNumber}
          </Button>
          <Button type="button" className="secondary" onClick={dismiss}>
            Keep order
          </Button>
        </div>
      </form>
    </dialog>
  );
}
