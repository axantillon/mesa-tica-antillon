import { resolveConfig } from "../../../../../../operations/config.ts";
import { fulfill } from "../../../../../../orders/fulfillment.ts";
import type { Change } from "../../../../../../orders/fulfillment.ts";
import {
  authorizedRead,
  exactFields,
  onlyPost,
  staffBody,
  staffError,
  staffReply,
  staffRoute,
} from "../../../../../../staff/http.ts";
import type { TicketParams } from "../../../../../../staff/http.ts";
import { cookieToken } from "../../../../../../staff/session.ts";
import { isStatus, parseTicketId } from "../../../../../../staff/types.ts";

export const dynamic = "force-dynamic";
export {
  onlyPost as GET,
  onlyPost as HEAD,
  onlyPost as PUT,
  onlyPost as PATCH,
  onlyPost as DELETE,
  onlyPost as OPTIONS,
};

function parseChange(body: unknown): Change | null {
  const common = ["sessionId", "expectedRevision", "target"];
  const cancellation =
    exactFields(body, ...common, "reason", "confirmed") && body.target === "Cancelled";
  if (!cancellation && !exactFields(body, ...common)) return null;
  const { sessionId, expectedRevision, target } = body;
  if (
    typeof sessionId !== "string" ||
    !/^[\w-]{22}$/.test(sessionId) ||
    typeof expectedRevision !== "number" ||
    !Number.isSafeInteger(expectedRevision) ||
    expectedRevision < 0 ||
    !isStatus(target)
  )
    return null;
  if (target !== "Cancelled") return { sessionId, expectedRevision, target };
  if (!cancellation || typeof body.reason !== "string" || typeof body.confirmed !== "boolean")
    return null;
  return { sessionId, expectedRevision, target, reason: body.reason, confirmed: body.confirmed };
}

export function POST(request: Request, context: TicketParams) {
  return staffRoute(async () => {
    const config = resolveConfig();
    if (request.headers.get("origin") !== config.origin) return staffError(403);
    // Check access before any ticket-specific validation, and again under the write lock.
    const access = authorizedRead(request, () => staffReply(null, 204));
    if (access.status !== 204) return access;
    const parsed = await staffBody(request, config.origin);
    if (parsed instanceof Response) return parsed;
    const id = parseTicketId((await context.params).id);
    const change = parseChange(parsed.body);
    const token = cookieToken(request);
    if (!token) return staffError(401);
    if (id === null || !change) return staffError(400);
    const result = fulfill(config, token, id, change);
    switch (result.status) {
      case 200:
        return staffReply(result.detail);
      case 409:
        return staffReply(
          {
            detail: result.detail,
            attemptedTarget: result.attemptedTarget,
            pickupNumber: result.pickupNumber,
          },
          409,
        );
      case 422:
        return staffReply({ error: result.error }, 422);
      default:
        return staffError(result.status);
    }
  });
}
