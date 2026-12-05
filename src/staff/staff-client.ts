import type { Target } from "./navigation.ts";
import { hasCompleteHistory, isStatus } from "./types.ts";
import type { StaffIdentity, StaffSnapshot } from "./types.ts";

type Result = { status: number; body: unknown };
const deadline = 4500;

function instant(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function mealLine(value: unknown, prices: boolean) {
  const line = object(value);
  return (
    line &&
    typeof line.name === "string" &&
    Number.isSafeInteger(line.quantity) &&
    (!prices || (Number.isSafeInteger(line.unitCRC) && Number.isSafeInteger(line.subtotalCRC)))
  );
}

function queueRow(value: unknown) {
  const row = object(value);
  return (
    row &&
    typeof row.id === "string" &&
    typeof row.pickupNumber === "string" &&
    instant(row.submittedAt) &&
    isStatus(row.status) &&
    Array.isArray(row.lines) &&
    row.lines.length > 0 &&
    row.lines.every((line) => mealLine(line, false))
  );
}

function historyEvent(value: unknown) {
  const event = object(value);
  return (
    event &&
    instant(event.occurredAt) &&
    isStatus(event.status) &&
    (event.previousStatus === null || isStatus(event.previousStatus)) &&
    (event.source === "checkout" || event.source === "employee") &&
    (event.employeeName === null || typeof event.employeeName === "string") &&
    Number.isSafeInteger(event.revision)
  );
}

export function object(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

export function identityFrom(value: unknown): StaffIdentity | undefined {
  const data = object(value);
  if (
    data &&
    typeof data.sessionId === "string" &&
    typeof data.employeeId === "string" &&
    typeof data.employeeName === "string" &&
    instant(data.expiresAt)
  ) {
    return {
      sessionId: data.sessionId,
      employeeId: data.employeeId,
      employeeName: data.employeeName,
      expiresAt: data.expiresAt,
    };
  }
  return undefined;
}

export function snapshotFrom(value: unknown, target: Target): StaffSnapshot | undefined {
  const data = object(value);
  if (!data || !identityFrom(data) || !instant(data.checkedAt)) return undefined;
  if (
    !target.ticket &&
    data.kind === "queue" &&
    data.filter === target.filter &&
    Array.isArray(data.rows) &&
    data.rows.every(queueRow)
  ) {
    return data as StaffSnapshot;
  }
  if (
    target.ticket === data.id &&
    data.kind === "detail" &&
    Number.isSafeInteger(data.revision) &&
    isStatus(data.status) &&
    typeof data.pickupNumber === "string" &&
    instant(data.submittedAt) &&
    Number.isSafeInteger(data.totalCRC) &&
    Array.isArray(data.lines) &&
    data.lines.length > 0 &&
    data.lines.every((line) => mealLine(line, true)) &&
    Array.isArray(data.history) &&
    Array.isArray(data.allowedActions) &&
    data.history.every(historyEvent) &&
    typeof data.revision === "number" &&
    hasCompleteHistory(data.history, data.status, data.revision) &&
    data.allowedActions.every(isStatus)
  ) {
    return data as StaffSnapshot;
  }
  return undefined;
}

export async function request(
  path: string,
  body?: object,
  controller = new AbortController(),
): Promise<Result> {
  const timeout = setTimeout(() => controller.abort(), deadline);
  try {
    const response = await fetch(path, {
      cache: "no-store",
      redirect: "error",
      signal: controller.signal,
      ...(body && {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    });
    const json = await response.json().catch(() => undefined);
    return { status: response.status, body: json };
  } catch {
    return { status: 0, body: undefined };
  } finally {
    clearTimeout(timeout);
  }
}
