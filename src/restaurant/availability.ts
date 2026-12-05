import { openVerified, transaction } from "../db/open.ts";

export function setAvailability(dishId: string, available: boolean) {
  const db = openVerified(undefined, false);
  try {
    return transaction(db, "write", () => {
      const dish = db.prepare("SELECT name, available FROM dishes WHERE id = ?").get(dishId) as
        | { name: string; available: number }
        | undefined;
      if (!dish) return null;
      if (dish.available !== Number(available)) {
        db.prepare("UPDATE dishes SET available = ? WHERE id = ?").run(Number(available), dishId);
      }
      return dish.name;
    });
  } finally {
    db.close();
  }
}
