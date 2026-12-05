import { noStore } from "../../../ordering/checkout-request.ts";
import { isTrackingToken } from "../../../ordering/tracking-token.ts";
import { readTrackedOrder } from "../../../tracking/read-order.ts";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  if (new URL(request.url).search || request.body)
    return noStore({ error: "invalid-request" }, 400);

  const token = /^Bearer (\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!isTrackingToken(token)) return noStore({ error: "invalid-link" }, 401);

  try {
    const snapshot = readTrackedOrder(token);
    return snapshot ? noStore(snapshot) : noStore({ error: "invalid-link" }, 401);
  } catch {
    return noStore({ error: "unavailable" }, 503);
  }
}

function unsupported() {
  const response = noStore({ error: "method-not-allowed" }, 405);
  response.headers.set("Allow", "GET");
  return response;
}

export {
  unsupported as DELETE,
  unsupported as HEAD,
  unsupported as OPTIONS,
  unsupported as PATCH,
  unsupported as POST,
  unsupported as PUT,
};
