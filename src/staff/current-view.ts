import { CancellationDrafts } from "./cancellation-draft.ts";
import type { Choice } from "./change-action.ts";
import { actionLabel, changeBody } from "./change-action.ts";
import { browserTarget, staffUrl } from "./navigation.ts";
import type { Target } from "./navigation.ts";
import { operatorHandoff, reconcileChange, waitingForChange } from "./recover-change.ts";
import { identityFrom, object, request, snapshotFrom } from "./staff-client.ts";
import type { StaffIdentity, StaffSnapshot } from "./types.ts";

type Freshness = "loading" | "current" | "stale" | "failed" | "missing";
type Access = "checking" | "authorized" | "locked" | "signing-out" | "unconfirmed";
type Recovery = { choice: Choice; message: string; resolved: boolean; checkedAt?: string };
type View = {
  target: Target;
  access: Access;
  generation: number;
  identity?: StaffIdentity;
  snapshot?: StaffSnapshot;
  freshness: Freshness;
  notice: string;
  announcement: string;
  sending: boolean;
  recovery?: Recovery;
};
const pollInterval = 2000;
const outKey = "mesa.staff.sign-out.pending";
const outComplete = "mesa.staff.sign-out.complete";

const firstView: View = {
  target: { filter: "Active" },
  access: "checking",
  generation: 0,
  freshness: "loading",
  notice: "",
  announcement: "",
  sending: false,
};

export class StaffView {
  private view = firstView;
  private listeners = new Set<() => void>();
  private expiry = Infinity;
  private expiryTimer?: ReturnType<typeof setTimeout>;
  private poll?: ReturnType<typeof setTimeout>;
  private controller?: AbortController;
  private sequence = 0;
  private mutation?: Choice;
  private revisions = new Map<string, number>();
  private recoveries = new Map<string, Recovery>();
  private signInBusy = false;
  private signInAttempt = 0;
  private guarded = true;
  private disposed = true;
  readonly drafts = new CancellationDrafts();

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  state = () => this.view;
  serverState = () => firstView;

  private patch(update: Partial<View>) {
    this.view = { ...this.view, ...update };
    for (const listener of this.listeners) listener();
  }

  private invalidateRead() {
    this.sequence++;
    this.controller?.abort();
    this.controller = undefined;
    clearTimeout(this.poll);
  }

  private schedule() {
    clearTimeout(this.poll);
    if (this.view.recovery && !this.view.recovery.resolved) return;
    if (
      !this.disposed &&
      document.visibilityState === "visible" &&
      !this.controller &&
      (this.view.access === "authorized" || this.view.access === "checking")
    ) {
      this.poll = setTimeout(() => {
        void this.read();
      }, pollInterval);
    }
  }

  private key(employee: string, ticket: string) {
    return employee + "/" + ticket;
  }

  private activeRecovery(identity = this.view.identity, ticket = this.view.target.ticket) {
    return identity && ticket
      ? this.recoveries.get(this.key(identity.employeeId, ticket))
      : undefined;
  }

  private retain(choice: Choice) {
    const recovery = { choice, message: waitingForChange(choice), resolved: false };
    this.recoveries.set(this.key(choice.employeeId, choice.ticketId), recovery);
    return recovery;
  }

  private closeAccess(notice: string, access: Access = "locked") {
    this.invalidateRead();
    this.signInBusy = false;
    this.signInAttempt++;
    clearTimeout(this.expiryTimer);
    this.expiry = Infinity;
    this.revisions.clear();
    this.guarded = true;
    if (this.mutation) this.retain(this.mutation);
    this.mutation = undefined;
    this.drafts.lock();
    this.patch({
      generation: this.view.generation + 1,
      access,
      notice,
      announcement: "",
      identity: undefined,
      snapshot: undefined,
      recovery: undefined,
      sending: false,
      freshness: "loading",
    });
  }

  private deadlineReached() {
    if (performance.now() < this.expiry) return false;
    this.closeAccess("Your staff sign-in expired. Sign in to continue.");
    return true;
  }

  private setExpiry(identity: StaffIdentity, checkedAt: string, sentAt: number) {
    // The request's start bounds the remaining lifetime conservatively despite response delay.
    const remaining = Date.parse(identity.expiresAt) - Date.parse(checkedAt);
    this.expiry = Math.min(this.expiry, sentAt + remaining);
    clearTimeout(this.expiryTimer);
    if (this.deadlineReached()) return false;
    this.expiryTimer = setTimeout(() => {
      this.deadlineReached();
    }, this.expiry - performance.now());
    return true;
  }

  start() {
    this.disposed = false;
    this.patch({ target: browserTarget() });
    window.addEventListener("popstate", this.onBack);
    window.addEventListener("online", this.onOnline);
    window.addEventListener("offline", this.onOffline);
    window.addEventListener("pagehide", this.conceal);
    window.addEventListener("pageshow", this.onShow);
    window.addEventListener("storage", this.onStorage);
    document.addEventListener("visibilitychange", this.onVisibility);
    let pending = false;
    try {
      pending = sessionStorage.getItem(outKey) === "yes" || Boolean(localStorage.getItem(outKey));
    } catch {
      /* optional tab storage */
    }
    if (pending) this.closeAccess("Sign-out is unconfirmed. Retry sign-out.", "unconfirmed");
    else void this.read();
    return () => {
      this.disposed = true;
      this.invalidateRead();
      clearTimeout(this.expiryTimer);
      window.removeEventListener("popstate", this.onBack);
      window.removeEventListener("online", this.onOnline);
      window.removeEventListener("offline", this.onOffline);
      window.removeEventListener("pagehide", this.conceal);
      window.removeEventListener("pageshow", this.onShow);
      window.removeEventListener("storage", this.onStorage);
      document.removeEventListener("visibilitychange", this.onVisibility);
    };
  }

  private onBack = () => {
    this.enter(browserTarget());
  };
  private onOnline = () => {
    void this.read(true);
  };
  private onOffline = () => {
    if (this.view.access !== "authorized") return;
    this.invalidateRead();
    this.failRead();
  };
  private onVisibility = () => {
    if (document.visibilityState === "hidden") this.conceal();
    else void this.read(true);
  };
  private onShow = (event: PageTransitionEvent) => {
    if (event.persisted) void this.read(true);
  };
  private conceal = () => {
    this.guarded = true;
    this.invalidateRead();
    this.patch({ announcement: "" });
  };
  isGuarded = () => this.guarded;

  private onStorage = (event: StorageEvent) => {
    if (!event.newValue || (event.key !== outKey && event.key !== outComplete)) return;
    if (event.key === outComplete) {
      try {
        sessionStorage.removeItem(outKey);
      } catch {
        /* optional tab storage */
      }
      if (this.view.access !== "signing-out") this.closeAccess("Staff signed out in another tab.");
      return;
    }
    this.drafts.clear();
    this.recoveries.clear();
    this.mutation = undefined;
    if (this.view.access === "signing-out") return;
    this.closeAccess(
      "Another tab started sign-out. Retry sign-out if it remains unconfirmed.",
      "unconfirmed",
    );
  };

  navigate(target: Target, leavingAnchor?: Target["anchor"]) {
    if (leavingAnchor) history.replaceState({ ...history.state, staffAnchor: leavingAnchor }, "");
    history.pushState({ staffAnchor: target.anchor }, "", staffUrl(target));
    this.enter(target);
  }

  private enter(target: Target) {
    this.invalidateRead();
    this.guarded = true;
    this.patch({
      target,
      freshness: "loading",
      snapshot: undefined,
      notice: "",
      announcement: "",
      recovery: undefined,
      sending: this.mutation?.ticketId === target.ticket && Boolean(this.mutation),
    });
    void this.read();
  }

  async signIn(login: string, password: string) {
    if (this.signInBusy || this.view.access !== "locked") return;
    this.signInBusy = true;
    const attempt = ++this.signInAttempt;
    const start = performance.now();
    this.patch({ notice: "", sending: true });
    const result = await request("/api/staff/session", { login, password });
    if (this.disposed || attempt !== this.signInAttempt) return;
    this.signInBusy = false;
    const identity = result.status === 200 ? identityFrom(result.body) : undefined;
    const checkedAt = object(result.body)?.checkedAt;
    if (!identity || typeof checkedAt !== "string" || !Number.isFinite(Date.parse(checkedAt))) {
      const notice =
        result.status === 429
          ? "Too many sign-in attempts. Wait a minute and try again."
          : result.status === 400 || result.status === 401
            ? "Check your staff login and password."
            : "Could not sign in. Check the connection and try again.";
      this.patch({ notice, announcement: notice, sending: false });
      return;
    }
    const current = this.view.target;
    const target = current.ticket ? current : { filter: "Active" as const };
    if (!target.ticket) history.replaceState(history.state, "", staffUrl(target));
    this.patch({
      target,
      access: "checking",
      identity,
      generation: this.view.generation + 1,
      notice: "",
      announcement: "",
      freshness: "loading",
      sending: false,
    });
    if (this.setExpiry(identity, checkedAt, start)) await this.read(true);
  }

  async signOut() {
    if (this.view.access === "signing-out") return;
    this.drafts.clear();
    this.recoveries.clear();
    this.mutation = undefined;
    this.closeAccess("Signing out…", "signing-out");
    try {
      sessionStorage.setItem(outKey, "yes");
    } catch {
      /* in-memory access is still closed */
    }
    try {
      localStorage.setItem(outKey, String(performance.timeOrigin + performance.now()));
    } catch {
      /* storage may be unavailable */
    }
    const result = await request("/api/staff/sign-out", {});
    if (this.disposed || this.state().access !== "signing-out") return;
    if (result.status === 204) {
      try {
        sessionStorage.removeItem(outKey);
      } catch {
        /* optional tab storage */
      }
      try {
        localStorage.removeItem(outKey);
        localStorage.setItem(outComplete, String(performance.timeOrigin + performance.now()));
      } catch {
        /* optional browser storage */
      }
      this.closeAccess("Signed out.");
    } else {
      this.closeAccess("Sign-out is unconfirmed. Retry sign-out.", "unconfirmed");
    }
  }

  private failRead() {
    const freshness = this.view.snapshot && !this.guarded ? "stale" : "failed";
    const announcement =
      this.view.freshness === freshness
        ? this.view.announcement
        : freshness === "stale"
          ? "Information may be out of date."
          : "The current view could not be loaded.";
    this.patch({ freshness, announcement });
  }

  async read(explicit = false) {
    if (
      this.disposed ||
      (this.view.access !== "checking" && this.view.access !== "authorized") ||
      this.deadlineReached() ||
      (this.controller && !explicit)
    )
      return;
    this.invalidateRead();
    const controller = new AbortController();
    this.controller = controller;
    const { target, generation } = this.view;
    const sequence = this.sequence;
    const url = target.ticket
      ? `/api/staff/orders/${encodeURIComponent(target.ticket)}`
      : `/api/staff/orders?filter=${target.filter}`;
    const sentAt = performance.now();
    const result = await request(url, undefined, controller);
    if (this.disposed || generation !== this.view.generation || this.deadlineReached()) return;
    if (result.status === 401 || result.status === 403) {
      this.closeAccess(
        result.status === 401
          ? "Sign in to access staff fulfillment."
          : "An authorized staff account is required.",
      );
      return;
    }
    if (sequence !== this.sequence) return;
    this.controller = undefined;
    const data = result.status === 200 ? snapshotFrom(result.body, target) : undefined;
    if (result.status === 404 && target.ticket) {
      this.guarded = false;
      this.patch({
        snapshot: undefined,
        freshness: "missing",
        announcement: "This ticket could not be opened.",
      });
    } else if (data) {
      const identity = identityFrom(data);
      if (!identity) return;
      if (this.view.identity && identity.sessionId !== this.view.identity.sessionId) {
        this.closeAccess("", "checking");
        this.patch({ identity });
        if (this.setExpiry(identity, data.checkedAt, sentAt)) void this.read(true);
        return;
      }
      if (!this.setExpiry(identity, data.checkedAt, sentAt)) return;
      this.receive(data, identity, explicit);
    } else this.failRead();
    this.schedule();
  }

  private receive(data: StaffSnapshot, identity: StaffIdentity, requested = false) {
    const previous = this.view.snapshot;
    const olderRevision =
      data.kind === "detail" && data.revision < (this.revisions.get(data.id) ?? -1);
    if (
      olderRevision ||
      (previous && Date.parse(data.checkedAt) < Date.parse(previous.checkedAt))
    ) {
      // A gated view must wait for a current read even if it remembers a newer snapshot.
      if (this.guarded) this.failRead();
      return;
    }
    if (data.kind === "detail") this.revisions.set(data.id, data.revision);
    this.guarded = false;
    let recovery = this.activeRecovery(identity, data.kind === "detail" ? data.id : undefined);
    if (data.kind === "detail") {
      if (
        !data.allowedActions.includes("Cancelled") &&
        (previous?.kind !== "detail" || previous.revision !== data.revision)
      ) {
        this.drafts.write(identity.employeeId, data.id, "");
      }
      if (
        recovery &&
        (requested ||
          !recovery.resolved ||
          previous?.kind !== "detail" ||
          previous.revision !== data.revision)
      ) {
        const message = reconcileChange(recovery.choice, data);
        recovery = message
          ? { ...recovery, message, resolved: true, checkedAt: data.checkedAt }
          : { ...recovery, message: waitingForChange(recovery.choice), resolved: false };
        this.recoveries.set(this.key(identity.employeeId, data.id), recovery);
      }
    }
    const changed =
      previous?.kind === "detail" && data.kind === "detail" && previous.revision !== data.revision;
    const queueChanged =
      previous?.kind === "queue" &&
      data.kind === "queue" &&
      (previous.rows.length !== data.rows.length ||
        previous.rows.some(
          (row, index) =>
            row.id !== data.rows[index]?.id || row.status !== data.rows[index]?.status,
        ));
    const announcement =
      recovery?.message !== this.view.recovery?.message && recovery
        ? recovery.message
        : changed
          ? `Order ${data.pickupNumber} is ${data.status}.`
          : queueChanged
            ? `${data.filter} queue updated. ${data.rows.length} matching orders.`
            : this.view.freshness === "stale" || this.view.freshness === "failed"
              ? "Current information loaded."
              : this.view.announcement;
    this.patch({
      snapshot: data,
      identity,
      access: "authorized",
      freshness: "current",
      recovery,
      announcement,
    });
  }

  async submit(choice: Choice, reason?: string) {
    const { snapshot, generation, identity, target, freshness, recovery } = this.view;
    if (
      this.deadlineReached() ||
      this.guarded ||
      this.mutation ||
      freshness !== "current" ||
      !snapshot ||
      snapshot.kind !== "detail" ||
      choice.ticketId !== target.ticket ||
      choice.sessionId !== identity?.sessionId ||
      (recovery && !recovery.resolved)
    )
      return;
    this.recoveries.delete(this.key(choice.employeeId, choice.ticketId));
    this.mutation = choice;
    this.invalidateRead();
    this.patch({ sending: true, notice: "", announcement: "", recovery: undefined });
    this.schedule();
    const reply = await request(
      `/api/staff/orders/${choice.ticketId}/changes`,
      changeBody(choice, reason),
    );
    if (this.disposed || generation !== this.view.generation || this.deadlineReached()) return;
    const sameTicket = this.view.target.ticket === choice.ticketId;
    this.mutation = undefined;
    if (reply.status === 401 || reply.status === 403) {
      this.closeAccess("Staff access changed. Sign in and review the current ticket.");
      return;
    }
    if (sameTicket) this.invalidateRead();
    const body = object(reply.body);
    const data = snapshotFrom(reply.status === 409 ? body?.detail : body, target);
    let notice = "";
    if (
      (reply.status === 200 || reply.status === 409) &&
      data?.kind === "detail" &&
      data.sessionId === choice.sessionId &&
      data.revision > choice.revision &&
      (reply.status === 409
        ? body?.attemptedTarget === choice.target && body.pickupNumber === choice.pickupNumber
        : data.history[choice.revision + 1]?.status === choice.target &&
          data.history[choice.revision + 1]?.employeeName === identity.employeeName)
    ) {
      if (sameTicket && document.visibilityState === "visible" && !this.guarded) {
        this.receive(data, identity);
      }
      if (reply.status === 200) {
        notice = `${actionLabel(choice.target)} recorded for order ${choice.pickupNumber}.`;
        if (choice.target === "Cancelled")
          this.drafts.write(choice.employeeId, choice.ticketId, "");
      } else {
        const latest = this.view.snapshot;
        const status =
          sameTicket && latest?.kind === "detail" && latest.revision > data.revision
            ? latest.status
            : data.status;
        notice = `${actionLabel(choice.target)} for order ${choice.pickupNumber} conflicted with another change. Current status is ${status}. Review the ticket before choosing another action.`;
        if (choice.target === "Collected" && status === "Cancelled")
          notice += " " + operatorHandoff(choice.pickupNumber);
      }
    } else if ([400, 404, 415, 422].includes(reply.status) && typeof body?.error === "string") {
      notice = body.error;
    } else {
      const unresolved = this.retain(choice);
      if (sameTicket) this.patch({ recovery: unresolved });
      notice = unresolved.message;
    }
    if (sameTicket) {
      this.patch({
        sending: false,
        notice: this.activeRecovery() ? "" : notice,
        announcement: notice,
      });
      if (!this.activeRecovery() || this.guarded) void this.read(true);
    }
  }
}
