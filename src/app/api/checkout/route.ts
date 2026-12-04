import { decideCheckout } from "../../../ordering/checkout-decision.ts";
import { attemptDigest, noStore, parseBasket } from "../../../ordering/checkout-request.ts";

export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  const digest = attemptDigest(request);
  if (!digest) return noStore({ error: "invalid-credential" }, 401);
  const media = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (media !== "application/json")
    return noStore(
      { error: "unsupported-media", correction: "Submit the reviewed basket as JSON." },
      415,
    );
  let basket: ReturnType<typeof parseBasket>;
  try {
    basket = parseBasket(await request.json());
  } catch (error) {
    return noStore(
      {
        error: "invalid-basket",
        correction:
          error instanceof SyntaxError ? "Send a valid reviewed basket." : (error as Error).message,
      },
      400,
    );
  }
  try {
    return noStore(decideCheckout(digest, basket));
  } catch {
    return noStore({ error: "unavailable" }, 503);
  }
}
