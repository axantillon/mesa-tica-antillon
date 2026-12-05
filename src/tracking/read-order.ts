import { readVerified } from "../db/open.ts";
import { guestSummary } from "../orders/guest-summary.ts";
import { readRestaurant } from "../restaurant/menu.ts";

export function readTrackedOrder(
  token: string,
  config?: Parameters<typeof readVerified>[1],
  now = () => new Date(),
) {
  return readVerified((db) => {
    // The first read fixes the SQLite snapshot, including the status seen by this check.
    const order = db.prepare("SELECT id, status FROM orders WHERE tracking_token = ?").get(token);
    const checkedAt = now().toISOString();
    const restaurant = readRestaurant(db);
    return order ? { ...guestSummary(db, Number(order.id), restaurant), checkedAt } : null;
  }, config);
}
