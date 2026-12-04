export const restaurantZone = "America/Costa_Rica";
export const weekdays = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
export type Interval = { weekday: number; start: number; end: number };

const clock = new Intl.DateTimeFormat("en-US", {
  timeZone: restaurantZone,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
});
const dateLabel = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
});

export function timeLabel(minutes: number) {
  const hour = Math.floor(minutes / 60) % 24;
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

export function openingHours(hours: Interval[], instant: Date) {
  const local = Object.fromEntries(
    clock.formatToParts(instant).map((part) => [part.type, Number(part.value)]),
  );
  const day = new Date(Date.UTC(local.year, local.month - 1, local.day));
  const weekday = day.getUTCDay();
  const minute = local.hour * 60 + local.minute;
  const current = hours.find(
    (row) => row.weekday === weekday && row.start <= minute && minute < row.end,
  );
  const today = hours.filter((row) => row.weekday === weekday);
  const week = weekdays.map((name, index) => ({
    name,
    hours: hours
      .filter((row) => row.weekday === index)
      .map((row) => `${timeLabel(row.start)}–${timeLabel(row.end)}`),
  }));
  let nextOpening = null;
  if (!current) {
    for (let days = 0; days <= 7; days++) {
      const next = hours.find(
        (row) => row.weekday === (weekday + days) % 7 && (days > 0 || row.start > minute),
      );
      if (next) {
        day.setUTCDate(day.getUTCDate() + days);
        nextOpening = `${dateLabel.format(day)} at ${timeLabel(next.start)}`;
        break;
      }
    }
  }
  return {
    open: Boolean(current),
    nextOpening,
    today: today.map((row) => `${timeLabel(row.start)}–${timeLabel(row.end)}`),
    week,
    localTime: `${clock.format(instant)} (Costa Rica)`,
  };
}
