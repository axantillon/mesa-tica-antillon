import type { Menu } from "../restaurant/menu.ts";

export function ServiceNotice({ menu, weekly = false }: { menu: Menu | null; weekly?: boolean }) {
  if (!menu)
    return (
      <p className="notice">
        Ordering is unavailable right now. Try checking the menu again later.
      </p>
    );
  const { service, restaurant } = menu;
  const everyDay = service.week[0].hours.join(", ");
  const same = everyDay && service.week.every((day) => day.hours.join(", ") === everyDay);
  return (
    <div className="hours" data-open={service.open}>
      <p className="status-word">
        {service.open ? "Open for pickup orders" : "Closed for new orders"}
      </p>
      {!(weekly && same) && (
        <p>Today (Costa Rica) · {service.today.join(", ") || "No scheduled service"}</p>
      )}
      {weekly &&
        (same ? (
          <p>Daily · {everyDay}</p>
        ) : (
          <details>
            <summary>Weekly hours (Costa Rica)</summary>
            <ul>
              {service.week.map((day) => (
                <li key={day.name}>
                  {day.name} · {day.hours.join(", ") || "Closed"}
                </li>
              ))}
            </ul>
          </details>
        ))}
      {service.nextOpening && <p>Next opening · {service.nextOpening} (Costa Rica)</p>}
      {(weekly || (!service.open && !service.nextOpening)) && (
        <p>
          {restaurant.demoLabel} · {restaurant.demoAddress}
        </p>
      )}
    </div>
  );
}
