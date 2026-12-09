"use client";

import { Field, FieldError, FieldLabel } from "@ui-sdk/react/field";
import { Textarea } from "@ui-sdk/react/textarea";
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
      className="staff-dialog staff-card"
      aria-labelledby="cancel-title"
      aria-describedby="cancel-impact"
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
    >
      <h2 id="cancel-title">Cancel order {choice.pickupNumber}</h2>
      <p id="cancel-impact">
        If you confirm, the guest’s tracking page will show Cancelled and the reason you enter
        below. Describe the fulfillment problem and leave out personal details.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (stale) return;
          if (!text.trim()) {
            setError("Enter a reason for the guest.");
            input.current?.focus();
          } else confirm(text);
        }}
      >
        <Field className="staff-field" name="reason" invalid={Boolean(error)}>
          <FieldLabel>Reason for the guest</FieldLabel>
          <Textarea
            ref={input}
            rows={4}
            value={text}
            onValueChange={(value) => {
              onInput(value);
              if (error) setError("");
            }}
          />
          <FieldError className="error" match role="alert">
            {error}
          </FieldError>
        </Field>
        {!durable && (
          <Live>
            This browser can keep your draft only while this staff view is open and authorized.
          </Live>
        )}
        {stale && (
          <div className="notice staff-notice staff-dialog-warning">
            <Live>
              Ticket information is out of date. Check the current ticket before confirming.
            </Live>
            <Button type="button" className="secondary" onClick={check}>
              Check current ticket
            </Button>
          </div>
        )}
        <div className="staff-dialog-actions">
          <Button type="button" className="secondary" onClick={dismiss}>
            Keep order
          </Button>
          <Button type="submit" disabled={stale}>
            Confirm cancellation for order {choice.pickupNumber}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
