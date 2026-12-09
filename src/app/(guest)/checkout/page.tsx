import { Review } from "../../../ordering/review.tsx";
import { menuOrUnavailable } from "../../../restaurant/menu.ts";

export const dynamic = "force-dynamic";
export default function CheckoutPage() {
  return <Review menu={menuOrUnavailable()} />;
}
