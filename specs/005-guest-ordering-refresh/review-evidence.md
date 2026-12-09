# Guest ordering refresh evidence

## Baseline and visual comparison

The baseline used the application code from submitted commit `bf21fc4`. Its application and test files matched the starting feature branch. Both captures used a local production build, Chromium, and the seeded SQLite shift at noon in Costa Rica on December 4, 2026. The phone viewport was 390 × 844 CSS px and desktop was 1440 × 1000. The extra reflow captures used 320 × 690.

- **Menu.** Before the refresh, the header link said “Cart” both before and after adding Chicken casado, Vegetarian casado, and Iced tea. By the end of the phone and desktop menus it was above the viewport. On desktop, entry feedback changed the alignment of adjacent card actions. The refreshed menu uses consistent dish cards with reserved feedback space, links to the menu sections, one service block, and a cart action below the menu that stays in view after the header link scrolls away. Both cart links showed 3 after the adds.
- **Cart.** The baseline put a full dish-specific quantity label in each row and the total and review action in separate areas. The refreshed 390 px cart groups quantity, subtotal, and removal beneath each dish name and unit price. The desktop cart puts them in a row and keeps the total beside the dish list.
- **Review.** The baseline split the total, payment terms, and button across separate blocks. The refreshed phone view stacks the meal and payment sections. Desktop places them side by side. Both captures show ₡9,500 beside “Due at pickup,” with “Pay at pickup” and “Place order” in the same section.
- **Corrections.** Raising Chicken casado from ₡4,500 to ₡4,600 after review focused “Order not placed” in the cart. The correction linked to the affected row, which showed “Price updated.” The total changed to ₡9,600 in the screenshot and review was required again.

The local screenshot directory is `guest-ordering` in this chat’s visualizations folder. The main pairs use `before-{phone,desktop}-{menu,menu-end,cart,review}.png` and `after-{phone,desktop}-{menu,menu-end,cart,review}.png`. The price change uses `after-phone-price-change.png`. The 320 px captures use `after-320-{menu,menu-end,cart,review}.png`.

## Follow-up visual review

- At 390 × 844, the first Add button begins at about 481 px, roughly 169 px higher than in the initial refresh. Two dish controls now fit on the first screen. Pickup terms, opening status, hours, and category links are still visible. The fictional location and routine demo contact now sit below the menu. With no next opening, the contact still appears with the closing notice.
- Review now shows one “Due at pickup” label beside the exact total, with “Taxes included” above Place order. The updated phone and desktop captures show ₡9,500 for the same three items. The 320 px review still fits without horizontal overflow.
- Updated captures are in the local visualizations folder under `guest-ordering-polish`.

## Shared controls and semantics

- The existing UI SDK Button wrapper still renders Add, Remove, Review order, and Place order. The shared CSS owns touch sizing, type, color, hover, disabled, and focus states. Async actions use the SDK’s pending behavior to prevent repeat activation and preserve focus. Add and Place order suppress the SDK’s generic delayed announcement so their nearby status output supplies the action-specific message.
- The existing UI SDK Field, FieldLabel, FieldControl, and FieldError compose the cart quantity control. The visible label is “Quantity.” Dish-specific text inside the same label gives each field an accessible name such as “Quantity for Iced tea.” A numeric input mode prompts an appropriate keyboard while the application can retain and describe invalid text beside the field.
- Native anchors serve the header, cart dock, category links, correction links, and back links. These are navigation destinations and support keyboard activation, browser history, and opening links in other tabs. Native disclosure with `details` and `summary` handles alternate weekly schedules. Headings and lists express page and meal structure, and the existing native `output` provides one polite dish status. The cart badges have no live region, so an add does not have a second count announcement.
- The shared ordering provider reads the existing IndexedDB state and its same-tab and cross-tab notifications. The menu HTML renders before that read. The cart links show loading or unavailable when appropriate, and show “Pending order” for a saved submission instead of an editable quantity count. The refresh restores adding from the menu outside service hours, matching the original ordering specification. Review and order placement still require open service.

## Local verification

- Baseline and revised Ultracite lint and TypeScript checks passed. The revised production build and all 35 Node tests passed.
- The 12 targeted Chromium tests passed, including axe scans on the menu, cart, invalid quantity, and review. The rendered labels distinguish each Add, Remove, and quantity control. Invalid quantities retain the prior accepted quantity and expose the field error as its accessible description.
- Chromium regression coverage passed across 83 cases in two runs. The full run passed 82 and found one installation assertion that still expected the old availability label. The updated installation case passed on its isolated rerun.
- At 390 px, the test added two meals and a drink, confirmed each add beside its dish without moving focus or changing the scroll position, reached the cart from the dock, updated the count from another tab, reloaded with the saved quantities, and removed all lines. An invalid quantity left the count at the last saved valid value. Blocking JavaScript or denying IndexedDB produced distinct loading and unavailable states.
- At 320 px, Tab and Enter reached the three Add controls, the dock and the cart. The final dish and dock fit independently within the viewport. The keyboard run changed the tea quantity to two, reviewed ₡10,500, and observed one accepted ₡10,500 order with focus on its confirmation heading. A second tab saw the frozen pending basket while the submission was held and an empty cart after acceptance. The menu, cart and review had no horizontal overflow at 320 px, and the menu also reflowed at 200% root text size.
- A sold-out menu dish retained its name and price and had no Add control. A sold-out or removed dish at checkout preserved the remaining selection and blocked review while unavailable. Price increases, decreases, and offsetting changes all required fresh review. The initial rejected attempts created zero tickets.

## Remaining verification

Run a live screen-reader pass to confirm the timing and wording heard for Add, correction focus, invalid input, and pending order. Observe a participant ordering on a physical phone and verify the dock with mobile browser chrome and device safe areas. Compare the flow on other browser engines and repeat the smoke test in the hosted environment when this commit is deployed.

Behavior references [added-to-cart confirmation](https://baymard.com/ecommerce-design-examples/added-to-cart-confirmation), [checkout review](https://baymard.com/blog/checkout-flow-ux-optimization), [WCAG status messages](https://www.w3.org/WAI/WCAG21/Understanding/status-messages), and [WCAG focus visibility](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum).
