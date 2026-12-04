import type { Menu } from "../restaurant/menu.ts";
import { setQuantity } from "./browser-state.ts";
import type { CartRow } from "./browser-state.ts";
import type { Issue } from "./types.ts";

export function currentSelection(cart: CartRow[], menu: Menu | null) {
  const issues: Issue[] = [];
  const rows = cart.map((row) => {
    if (!menu) return row;
    const dish = menu.dishes.find((item) => item.id === row.dishId);
    const reasons: Issue["reasons"] = [];
    if (!dish) reasons.push("removed");
    if (dish && !dish.available) reasons.push("sold-out");
    if (dish && dish.name !== row.name) reasons.push("renamed");
    if (dish && dish.unitCRC !== row.unitCRC) reasons.push("repriced");
    if (reasons.length)
      issues.push({
        dishId: row.dishId,
        name: row.name,
        quantity: row.quantity,
        reviewedUnitCRC: row.unitCRC,
        observedName: dish?.name,
        observedUnitCRC: dish?.unitCRC,
        reasons,
      });
    return dish ? setQuantity({ ...row, name: dish.name, unitCRC: dish.unitCRC }, row.raw) : row;
  });
  return {
    rows,
    issues,
    blocked: issues.some(
      (issue) => issue.reasons.includes("removed") || issue.reasons.includes("sold-out"),
    ),
  };
}
