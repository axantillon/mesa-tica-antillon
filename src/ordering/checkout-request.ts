import { createHash } from "node:crypto";

import { rowSubtotal, sumCRC } from "./money.ts";
import type { Basket } from "./types.ts";

const opaque = /^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/;
export function attemptDigest(request: Request) {
  const authorization = request.headers.get("authorization");
  const match = /^Bearer (\S+)$/i.exec(authorization ?? "");
  return match && opaque.test(match[1])
    ? createHash("sha256").update(match[1]).digest("hex")
    : null;
}

export function objectRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function parseBasket(value: unknown): Basket {
  if (
    !objectRecord(value) ||
    value.version !== 1 ||
    !Array.isArray(value.rows) ||
    !value.rows.length
  ) {
    throw new Error("Review a nonempty selection using the current checkout page.");
  }
  const seen = new Set();
  const rows = value.rows.map((row) => {
    if (!objectRecord(row)) throw new Error("Review each selected dish again.");
    const { dishId, name, quantity, unitCRC, subtotalCRC } = row;
    if (
      typeof dishId !== "string" ||
      !dishId.trim() ||
      seen.has(dishId) ||
      typeof name !== "string" ||
      !name.trim() ||
      typeof quantity !== "number" ||
      typeof unitCRC !== "number" ||
      rowSubtotal(quantity, unitCRC) !== subtotalCRC
    ) {
      throw new Error("Review each selected dish, whole quantity and price again.");
    }
    seen.add(dishId);
    return { dishId, name, quantity, unitCRC, subtotalCRC };
  });
  const totalCRC = sumCRC(rows.map((row) => row.subtotalCRC));
  if (value.totalCRC !== totalCRC) throw new Error("Review the updated order total.");
  return { version: 1, rows, totalCRC };
}

export function noStore(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}
