"use client";

import { Field, FieldControl, FieldLabel } from "@ui-sdk/react/field";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { Button, Live } from "../components/ui/primitives.tsx";
import { StaffView } from "./current-view.ts";
import { Queue } from "./queue.tsx";
import { QueueReturn, TicketDetail } from "./ticket-detail.tsx";

export function StaffAccess() {
  const [view] = useState(() => new StaffView());
  const state = useSyncExternalStore(view.subscribe, view.state, view.serverState);
  const { access, freshness, target, notice, generation } = state;
  const protectedView = useRef<HTMLDivElement>(null);
  const signInHeading = useRef<HTMLHeadingElement>(null);
  const queueHeading = useRef<HTMLHeadingElement>(null);
  const guarded = view.isGuarded();
  const snapshot = guarded ? undefined : state.snapshot;

  useEffect(() => view.start(), [view]);
  useEffect(() => {
    const hide = () => {
      protectedView.current?.setAttribute("hidden", "");
    };
    window.addEventListener("pagehide", hide);
    const hideWhenBackgrounded = () => {
      if (document.visibilityState === "hidden") hide();
    };
    document.addEventListener("visibilitychange", hideWhenBackgrounded);
    return () => {
      window.removeEventListener("pagehide", hide);
      document.removeEventListener("visibilitychange", hideWhenBackgrounded);
    };
  }, []);
  useEffect(() => {
    if (access === "locked" && notice) signInHeading.current?.focus();
  }, [access, notice]);
  useEffect(() => {
    if (!guarded) protectedView.current?.removeAttribute("hidden");
  }, [guarded]);
  useEffect(() => {
    if (
      access === "authorized" &&
      !target.ticket &&
      !target.anchor &&
      document.activeElement === document.body
    ) {
      queueHeading.current?.focus();
    }
  }, [access, target.anchor, target.ticket]);

  if (access === "locked") {
    const invalid = notice === "Check your staff login and password.";
    return (
      <section className="staff-card staff-sign-in" aria-labelledby="staff-sign-in">
        <h1 id="staff-sign-in" tabIndex={-1} ref={signInHeading}>
          Staff sign-in
        </h1>
        <p>
          {target.ticket
            ? "Sign in with your staff account to open this ticket and check its history."
            : "Sign in with your staff account to open the kitchen queue."}
        </p>
        <div className={invalid ? "error" : undefined} id="staff-sign-in-message">
          <Live>{notice}</Live>
        </div>
        <form
          key={generation}
          aria-describedby={notice ? "staff-sign-in-message" : undefined}
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            event.currentTarget.reset();
            void view.signIn(String(data.get("login") ?? ""), String(data.get("password") ?? ""));
          }}
        >
          <Field className="staff-field" name="login" invalid={invalid}>
            <FieldLabel>Staff login</FieldLabel>
            <FieldControl autoComplete="username" required />
          </Field>
          <Field className="staff-field" name="password" invalid={invalid}>
            <FieldLabel>Password</FieldLabel>
            <FieldControl type="password" autoComplete="current-password" required />
          </Field>
          <Button type="submit" disabled={state.sending}>
            {state.sending ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </section>
    );
  }

  if (access === "signing-out" || access === "unconfirmed") {
    return (
      <section className="staff-card staff-sign-in">
        <h1>Staff sign-out</h1>
        <Live>{notice}</Live>
        {access === "unconfirmed" && (
          <Button type="button" onClick={() => void view.signOut()}>
            Retry sign-out
          </Button>
        )}
      </section>
    );
  }

  const waiting = !snapshot && freshness !== "failed" && freshness !== "missing";
  const showReadWarning = freshness === "stale" || freshness === "failed";
  const recovery = snapshot?.kind === "detail" ? state.recovery : undefined;
  const feedback = guarded
    ? ""
    : notice ||
      (freshness === "current" && state.announcement !== recovery?.message
        ? state.announcement
        : "");

  return (
    <div className="staff-workspace">
      <div className="staff-workspace-header">
        {target.ticket ? (
          <nav aria-label="Staff workspace">
            <QueueReturn view={view} target={target} />
          </nav>
        ) : (
          <h1 ref={queueHeading} tabIndex={-1}>
            Kitchen queue
          </h1>
        )}
        {state.identity && (
          <div className="staff-session">
            {!guarded && (
              <p className="muted staff-identity">Signed in as {state.identity.employeeName}</p>
            )}
            <Button
              type="button"
              className="secondary staff-sign-out"
              onClick={() => void view.signOut()}
            >
              Sign out
            </Button>
          </div>
        )}
      </div>
      {waiting && (
        <div className="staff-card staff-state">
          <Live>{target.ticket ? "Loading ticket and history…" : "Loading queue…"}</Live>
        </div>
      )}
      {freshness === "missing" && (
        <p className="notice staff-notice">This ticket could not be opened. Return to the queue.</p>
      )}
      <div
        className={showReadWarning ? "notice staff-notice staff-read-warning" : "visually-hidden"}
      >
        <Live>
          {freshness === "failed" &&
            "Could not load current information. Check the connection and try again."}
          {freshness === "stale" &&
            (snapshot?.kind === "detail" && snapshot.status === "Ready" && !recovery
              ? "This ticket may be out of date. Hold the meal if handoff is still pending."
              : "Information may be out of date. Showing the last successful check.")}
        </Live>
        {showReadWarning && (
          <Button type="button" className="secondary" onClick={() => void view.read(true)}>
            {freshness === "failed" ? "Try again" : "Check again"}
          </Button>
        )}
      </div>
      <div className={feedback ? "staff-workspace-feedback" : "visually-hidden"}>
        <Live>{feedback}</Live>
      </div>
      <div ref={protectedView} hidden={guarded && freshness !== "failed" && !waiting}>
        {!target.ticket && (
          <Queue
            key={generation}
            target={target}
            snapshot={snapshot?.kind === "queue" ? snapshot : undefined}
            navigate={(destination, anchor) => view.navigate(destination, anchor)}
          />
        )}
        {snapshot?.kind === "detail" && (
          <TicketDetail
            key={`${generation}/${snapshot.id}`}
            detail={snapshot}
            stale={freshness !== "current"}
            view={view}
          />
        )}
      </div>
    </div>
  );
}
