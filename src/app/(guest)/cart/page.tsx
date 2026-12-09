import { Cart } from "../../../ordering/cart.tsx";
import { menuOrUnavailable } from "../../../restaurant/menu.ts";

export const dynamic = "force-dynamic";
export default function CartPage() {
  return <Cart initialMenu={menuOrUnavailable()} />;
}
