import type { DatabaseSync } from "node:sqlite";

import { readVerified } from "../db/open.ts";
import { openingHours } from "./opening-hours.ts";
import type { Interval } from "./opening-hours.ts";

export type Restaurant = {
  name: string;
  zone: string;
  pickupCounter: string;
  pickupInstructions: string;
  customerNote: string;
  demoLabel: string;
  demoAddress: string;
};
export type Dish = {
  id: string;
  category: string;
  name: string;
  description: string;
  unitCRC: number;
  available: number;
};

export function readRestaurant(db: DatabaseSync) {
  const restaurant = db
    .prepare(`SELECT name, zone, pickup_counter AS pickupCounter, pickup_instructions AS pickupInstructions,
    customer_note AS customerNote, demo_label AS demoLabel, demo_address AS demoAddress FROM restaurant
    WHERE id = 1`)
    .get() as Restaurant | undefined;
  if (
    restaurant?.zone !== "America/Costa_Rica" ||
    Object.values(restaurant).some((field) => typeof field !== "string" || !field.trim())
  ) {
    throw new Error("Required restaurant settings are unavailable");
  }
  return { ...restaurant };
}

export function readMenu(db: DatabaseSync, date: Date) {
  const hours = db
    .prepare(
      "SELECT weekday, start_minute AS start, end_minute AS end FROM weekly_hours ORDER BY weekday, start_minute",
    )
    .all() as Interval[];
  const groups = db.prepare("SELECT id, name FROM categories ORDER BY position").all() as {
    id: string;
    name: string;
  }[];
  const dishes = db
    .prepare(`SELECT id, category_id AS category, name, description, unit_crc AS unitCRC,
    available FROM dishes ORDER BY category_id, position`)
    .all() as Dish[];
  return {
    restaurant: readRestaurant(db),
    service: openingHours(hours, date),
    groups: groups.map((row) => ({ ...row })),
    dishes: dishes.map((row) => ({ ...row })),
  };
}

export type Menu = ReturnType<typeof readMenu>;

export function currentMenu() {
  return readVerified((db) => readMenu(db, new Date()));
}

export function menuOrUnavailable() {
  try {
    return currentMenu();
  } catch {
    return null;
  }
}
