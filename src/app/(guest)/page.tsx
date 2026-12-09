import { MenuCartDock } from "../../ordering/cart-access.tsx";
import { AddDish, MenuControls } from "../../ordering/menu-client.tsx";
import { crc } from "../../ordering/money.ts";
import { ServiceNotice } from "../../ordering/service-notice.tsx";
import { menuOrUnavailable } from "../../restaurant/menu.ts";

export const dynamic = "force-dynamic";

export default function MenuPage() {
  const menu = menuOrUnavailable();
  const groups = (menu?.groups ?? [])
    .map((group) => ({
      ...group,
      dishes: menu?.dishes.filter((dish) => dish.category === group.id) ?? [],
    }))
    .filter((group) => group.dishes.length);
  return (
    <div className="guest-menu">
      <section className="hero" aria-label="Restaurant information">
        <div>
          <h1>Pickup ordering</h1>
          {menu && <p className="pickup-terms">{menu.restaurant.customerNote}</p>}
        </div>
        <ServiceNotice menu={menu} weekly />
      </section>
      <MenuControls />
      {menu && !groups.length && (
        <p className="notice">The menu is empty. Ordering is unavailable right now.</p>
      )}
      {groups.length > 1 && (
        <nav className="menu-index" aria-label="Menu sections">
          {groups.map((group) => (
            <a href={`#group-${group.id}`} key={group.id}>
              {group.name}
            </a>
          ))}
        </nav>
      )}
      {groups.map((group) => (
        <section className="menu-group" key={group.id} aria-labelledby={`group-${group.id}`}>
          <h2 id={`group-${group.id}`} tabIndex={-1}>
            {group.name}
          </h2>
          <ul className="catalog">
            {group.dishes.map((dish) => (
              <li key={dish.id} className="dish">
                <h3>{dish.name}</h3>
                <p className="muted">{dish.description}</p>
                <div className="dish-footer">
                  <strong className="amount">{crc(dish.unitCRC)}</strong>
                  {dish.available ? (
                    <AddDish dish={dish} />
                  ) : (
                    <span className="dish-sold-out">Unavailable</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {menu && (
        <footer className="menu-details muted">
          <p>{menu.restaurant.pickupCounter} · Fictional demo location</p>
          {(menu.service.open || menu.service.nextOpening) && (
            <p>
              {menu.restaurant.demoLabel} · {menu.restaurant.demoAddress}
            </p>
          )}
        </footer>
      )}
      <MenuCartDock />
    </div>
  );
}
