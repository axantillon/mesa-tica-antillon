import { noStore } from "../../../ordering/checkout-request.ts";
import { menuOrUnavailable } from "../../../restaurant/menu.ts";

export const dynamic = "force-dynamic";
export function GET() {
  const menu = menuOrUnavailable();
  return menu ? noStore(menu) : noStore({ error: "unavailable" }, 503);
}
