import { trackingToken } from "../ordering/tracking-token.ts";
import { firstFailure, invalidLink, progressAnnouncement } from "./progress.tsx";
import type { Freshness } from "./progress.tsx";
import { checkDeadline, readSnapshot } from "./read-snapshot.ts";
import type { TrackingResult, TrackingSnapshot } from "./read-snapshot.ts";

const retryDelay = 2000;

export type TrackingView = {
  freshness: Freshness;
  snapshot: TrackingSnapshot | null;
  announcement: string;
};

export const checking: TrackingView = { freshness: "checking", snapshot: null, announcement: "" };

type Opening = {
  href: string;
  token: string | null;
  view: TrackingView;
  active?: AbortController;
  timer?: number;
};

function accept(view: TrackingView, result: TrackingResult): TrackingView {
  if (result.kind === "invalid")
    return { ...checking, freshness: "invalid", announcement: invalidLink };
  if (result.kind === "unavailable") {
    if (!view.snapshot)
      return { ...checking, freshness: "unavailable", announcement: firstFailure };
    if (view.freshness === "last-known") return view;
    return {
      ...view,
      freshness: "last-known",
      announcement: progressAnnouncement(view.snapshot, true),
    };
  }
  const { summary } = result;
  const changed =
    view.freshness !== "current" ||
    view.snapshot?.status !== summary.status ||
    view.snapshot.guidance !== summary.guidance ||
    view.snapshot.cancellationReason !== summary.cancellationReason ||
    view.snapshot.demoContact?.address !== summary.demoContact?.address ||
    view.snapshot.demoContact?.label !== summary.demoContact?.label;
  return {
    freshness: "current",
    snapshot: summary,
    announcement: changed
      ? progressAnnouncement(summary, false, ["last-known", "unavailable"].includes(view.freshness))
      : view.announcement,
  };
}

export function followTracking(publish: (view: TrackingView) => void) {
  let opening: Opening | undefined;
  const visible = () => document.visibilityState === "visible";

  function retire(target: Opening) {
    window.clearTimeout(target.timer);
    const active = target.active;
    target.active = undefined;
    active?.abort();
  }

  function update(target: Opening, view: TrackingView) {
    target.view = view;
    publish(view);
  }

  function start(target: Opening) {
    if (
      opening !== target ||
      target.href !== location.href ||
      !visible() ||
      !target.token ||
      target.view.freshness === "invalid"
    )
      return;

    retire(target);
    const attempt = new AbortController();
    target.active = attempt;
    const settle = (result: TrackingResult) => {
      if (opening !== target || target.href !== location.href || target.active !== attempt) return;
      retire(target);
      update(target, accept(target.view, result));
      if (target.view.freshness !== "invalid" && visible())
        target.timer = window.setTimeout(() => start(target), retryDelay);
    };

    target.timer = window.setTimeout(() => settle({ kind: "unavailable" }), checkDeadline);
    readSnapshot(target.token, attempt.signal).then(settle);
  }

  function closeOpening() {
    const previous = opening;
    opening = undefined;
    if (previous) retire(previous);
  }

  function open(href: string) {
    closeOpening();
    const token = trackingToken(href);
    const current = { href, token, view: checking };
    opening = current;
    update(current, token ? checking : { ...checking, freshness: "invalid" });
    start(current);
  }

  const traverse = () => {
    if (opening?.href !== location.href) open(location.href);
  };
  const fragmentChanged = (event: HashChangeEvent) => {
    if (event.newURL === location.href) {
      traverse();
    } else if (opening?.href === event.oldURL) {
      // A second fragment navigation may already be queued. Retire the earlier opening now.
      leave();
    }
  };
  const visibility = () => {
    const current = opening;
    if (!current) return;
    if (!visible()) {
      retire(current);
    } else {
      if (current.view.snapshot) update(current, accept(current.view, { kind: "unavailable" }));
      start(current);
    }
  };
  const reconnect = () => {
    if (opening) start(opening);
  };
  const leave = () => {
    closeOpening();
    publish(checking);
  };
  const restore = (event: PageTransitionEvent) => {
    if (event.persisted) open(location.href);
  };
  window.addEventListener("hashchange", fragmentChanged);
  window.addEventListener("popstate", traverse);
  window.addEventListener("online", reconnect);
  window.addEventListener("pagehide", leave);
  window.addEventListener("pageshow", restore);
  document.addEventListener("visibilitychange", visibility);
  open(location.href);

  return () => {
    closeOpening();
    window.removeEventListener("hashchange", fragmentChanged);
    window.removeEventListener("popstate", traverse);
    window.removeEventListener("online", reconnect);
    window.removeEventListener("pagehide", leave);
    window.removeEventListener("pageshow", restore);
    document.removeEventListener("visibilitychange", visibility);
  };
}
