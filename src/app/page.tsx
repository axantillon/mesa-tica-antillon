import { AddDish, MenuControls } from "../ordering/menu-client.tsx";
import { crc } from "../ordering/money.ts";
import { ServiceNotice } from "../ordering/service-notice.tsx";
import { menuOrUnavailable } from "../restaurant/menu.ts";

export const dynamic = "force-dynamic";

export default function MenuPage() {
  const menu = menuOrUnavailable();
  return (
    <>
      <section className="hero" aria-label="Restaurant information">
        <div>
          <h1>Pickup ordering</h1>
          {menu && (
            <>
              <p>{menu.restaurant.customerNote}</p>
              <p className="muted">{menu.restaurant.pickupCounter} · Fictional demo location</p>
            </>
          )}
        </div>
        <ServiceNotice menu={menu} weekly />
      </section>
      <MenuControls />
      {menu && !menu.dishes.length && (
        <p className="notice">The menu is empty. Ordering is unavailable right now.</p>
      )}
      {menu?.groups.map((group) => {
        const dishes = menu.dishes.filter((dish) => dish.category === group.id);
        if (!dishes.length) return null;
        return (
          <section className="menu-group" key={group.id} aria-labelledby={`group-${group.id}`}>
            <h2 id={`group-${group.id}`}>{group.name}</h2>
            <ul className="catalog">
              {dishes.map((dish) => (
                <li key={dish.id}>
                  <h3>{dish.name}</h3>
                  <p className="muted">{dish.description}</p>
                  <div className="dish-footer">
                    <div>
                      <strong className="amount">{crc(dish.unitCRC)}</strong>
                      {dish.available ? <p>Available</p> : <p className="error">Unavailable</p>}
                    </div>
                    <AddDish dish={dish} open={menu.service.open} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
