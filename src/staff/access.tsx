"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { Button, Live } from "../components/ui/primitives.tsx";
import { StaffView } from "./current-view.ts";
import { localTime } from "./format.ts";
import { Queue } from "./queue.tsx";
import { QueueReturn, TicketDetail } from "./ticket-detail.tsx";

export function StaffAccess() {
  const [view] = useState(() => new StaffView());
  const state = useSyncExternalStore(view.subscribe, view.state, view.serverState);
  const { access, freshness, target, notice, generation } = state;
  const protectedView = useRef<HTMLDivElement>(null);
  const signInHeading = useRef<HTMLHeadingElement>(null);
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

  if (access === "locked") {
    return (
      <section className="panel staff-sign-in" aria-labelledby="staff-sign-in">
        <h1 id="staff-sign-in" tabIndex={-1} ref={signInHeading}>
          Staff sign-in
        </h1>
        <Live>{notice}</Live>
        <form
          key={generation}
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            event.currentTarget.reset();
            void view.signIn(String(data.get("login") ?? ""), String(data.get("password") ?? ""));
          }}
        >
          <label className="staff-field">
            Staff login <input name="login" autoComplete="username" required />
          </label>
          <label className="staff-field">
            Password{" "}
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          <Button type="submit" disabled={state.sending}>
            {state.sending ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </section>
    );
  }

  if (access === "signing-out" || access === "unconfirmed") {
    return (
      <section className="panel staff-sign-in">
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
  return (
    <div className="staff-workspace">
      <div className="staff-toolbar staff-workspace-header">
        {!target.ticket && <h1>Kitchen queue</h1>}
        {target.ticket && <QueueReturn view={view} target={target} />}
        {!guarded && state.identity && (
          <p className="muted staff-identity">Signed in as {state.identity.employeeName}</p>
        )}
        {state.identity && (
          <Button
            type="button"
            className="secondary staff-sign-out"
            onClick={() => void view.signOut()}
          >
            Sign out
          </Button>
        )}
      </div>
      <Live>{guarded ? "" : state.announcement}</Live>
      {!guarded && notice && notice !== state.announcement && <p>{notice}</p>}
      {waiting && <Live>{target.ticket ? "Loading ticket and history…" : "Loading queue…"}</Live>}
      {freshness === "missing" && <p>This ticket could not be opened. Return to the queue.</p>}
      {freshness === "failed" && (
        <div>
          <p>Could not load current information. Check the connection and try again.</p>
          <Button type="button" onClick={() => void view.read(true)}>
            Try again
          </Button>
        </div>
      )}
      {freshness === "stale" && (
        <div>
          <p>Information may be out of date. Showing the last successful check.</p>
          <Button type="button" onClick={() => void view.read(true)}>
            Check again
          </Button>
        </div>
      )}
      {snapshot && (
        <p className="muted staff-check">
          Last checked{" "}
          <time dateTime={snapshot.checkedAt}>{localTime(snapshot.checkedAt)} (Costa Rica)</time>
        </p>
      )}
      <div ref={protectedView} hidden={guarded && freshness !== "failed" && !waiting}>
        {!target.ticket && (
          <Queue
            key={`${generation}/${target.filter}`}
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
