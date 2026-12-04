import { attemptDigest, noStore } from "../../../../ordering/checkout-request.ts";
import { readDecision } from "../../../../ordering/read-decision.ts";

export const dynamic = "force-dynamic";
export function GET(request: Request) {
  const digest = attemptDigest(request);
  if (!digest) return noStore({ error: "invalid-credential" }, 401);
  if (new URL(request.url).search) return noStore({ error: "invalid-request" }, 400);
  try {
    return noStore(readDecision(digest));
  } catch {
    return noStore({ error: "unavailable" }, 503);
  }
}
