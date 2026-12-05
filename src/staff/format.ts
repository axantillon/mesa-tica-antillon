import { restaurantZone } from "../restaurant/opening-hours.ts";

const clock = new Intl.DateTimeFormat("en-US", {
  timeZone: restaurantZone,
  dateStyle: "medium",
  timeStyle: "medium",
});

export const localTime = (instant: string) => clock.format(new Date(instant));
