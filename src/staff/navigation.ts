import { isFilter } from "./types.ts";
import type { Filter } from "./types.ts";

export type Anchor = { row: string; nearby: string[]; top: number; y: number };
export type Target = { filter: Filter; ticket?: string; anchor?: Anchor };

export function browserTarget(): Target {
  const url = new URL(location.href);
  const filter = url.searchParams.get("filter");
  const ticket = /^\/staff\/orders\/([^/]+)\/?$/.exec(url.pathname)?.[1];
  return {
    filter: isFilter(filter) ? filter : "Active",
    ticket,
    anchor: history.state?.staffAnchor,
  };
}

export function staffUrl(target: Target) {
  const path = target.ticket ? `/staff/orders/${encodeURIComponent(target.ticket)}` : "/staff";
  return `${path}?filter=${target.filter}`;
}
