"use client";
import { Button as SDKButton } from "@ui-sdk/react/button";
import { Field, FieldControl, FieldError, FieldLabel } from "@ui-sdk/react/field";
import type { ComponentProps, ReactNode } from "react";

export function Button(props: ComponentProps<typeof SDKButton>) {
  return <SDKButton {...props} className={`button ${props.className ?? ""}`} />;
}

export function QuantityField({
  dishName,
  value,
  error,
  onChange,
}: {
  dishName: string;
  value: string;
  error?: string;
  onChange: (raw: string) => void;
}) {
  return (
    <Field invalid={Boolean(error)} className="quantity">
      <FieldLabel>
        Quantity<span className="visually-hidden"> for {dishName}</span>
      </FieldLabel>
      <FieldControl
        inputMode="numeric"
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
      {error && (
        <FieldError className="error" match>
          {error}
        </FieldError>
      )}
    </Field>
  );
}

export function Live({ children }: { children?: ReactNode }) {
  return (
    <output className="feedback" aria-atomic="true">
      {children}
    </output>
  );
}
