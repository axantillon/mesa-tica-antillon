import type { DatabaseSync } from "node:sqlite";

export function seedRestaurant(db: DatabaseSync) {
  db.prepare(`INSERT INTO restaurant VALUES (1, 'Mesa Tica', 'CRC', 'America/Costa_Rica',
    'Mesa Tica pickup counter', 'Collect at the Mesa Tica pickup counter. Show your order number and pay at collection.',
    'Pickup only. Pay at collection. Keep your tracking link private.', 'Demo contact — not monitored', 'demo-contact@example.invalid')`).run();
  const hours = db.prepare("INSERT INTO weekly_hours VALUES (?, 600, 1260)");
  for (let day = 0; day < 7; day++) hours.run(day);
  db.exec(
    "INSERT INTO categories VALUES ('meals', 1, 'Meals'), ('sides', 2, 'Sides'), ('drinks', 3, 'Drinks')",
  );
  const dish = db.prepare("INSERT INTO dishes VALUES (?, ?, ?, ?, ?, ?, ?)");
  dish.run(
    "chicken-casado",
    "meals",
    1,
    "Chicken casado",
    "Rice, beans, chicken, salad and plantain.",
    4500,
    1,
  );
  dish.run(
    "vegetarian-casado",
    "meals",
    2,
    "Vegetarian casado",
    "Rice, beans, vegetables, salad and plantain.",
    4000,
    1,
  );
  dish.run("fish-casado", "meals", 3, "Fish casado", "Rice, beans, fish and salad.", 5000, 0);
  dish.run(
    "beef-empanada",
    "sides",
    1,
    "Beef empanada",
    "Corn pastry filled with seasoned beef.",
    1500,
    1,
  );
  dish.run(
    "cheese-empanada",
    "sides",
    2,
    "Cheese empanada",
    "Corn pastry filled with cheese.",
    1400,
    1,
  );
  dish.run("garden-salad", "sides", 3, "Garden salad", "Lettuce, tomato and cucumber.", 2500, 1);
  dish.run("plantain-side", "sides", 4, "Plantain side", "Sweet fried plantain.", 1200, 1);
  dish.run("horchata", "drinks", 1, "Horchata", "Rice drink, 350 mL.", 1300, 1);
  dish.run("iced-tea", "drinks", 2, "Iced tea", "Unsweetened tea, 350 mL.", 1000, 1);
}
