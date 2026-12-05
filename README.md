# Mesa Tica

Mesa Tica is a pickup-ordering app for a fictional restaurant. Guests order and pay at collection,
staff manage fulfillment, and customers follow their orders through private tracking links.

## Local review

Use Node.js 24 (the checked-in version is in `.node-version`) and npm. From a fresh checkout:

```sh
npm ci
npm run db:init -- --new
npm run db:status
npm run dev
```

Open [the local menu](http://127.0.0.1:3000). Explicit first setup creates the supplied catalog,
schedule and two employee accounts. From the project root use `cat .local/staff-accounts.txt` to
read the local sign-ins privately. Open [the staff queue](http://127.0.0.1:3000/staff) and sign in with either provisioned account.
Use `npm run db:init` to check an existing installation. If storage is unavailable, use
`npm run db:status` and restore the original file at the configured path.

For a production build on the same local data, stop the development server and run
`npm run build` followed by `npm start`. For automated checks:

```sh
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run build
npm run test:e2e
```

Browser tests start their own loopback production listeners and isolated databases. The
[ordering quickstart](specs/001-guest-pickup-ordering/quickstart.md) describes the guest checks.
The [operations quickstart](specs/004-restaurant-operations/quickstart.md#1-open-the-restaurant)
includes the alternate local listener and storage path.

## Product and design

1. Start with the [user stories](context/user-stories.md) for the scope of each workflow.
   The [product specification](context/product-specification.md) defines the behavior, and the
   [acceptance criteria](context/acceptance.md) describe the required outcomes and [proposed quality benchmarks](context/acceptance.md#proposed-quality-benchmarks).
2. The [restaurant and menu](context/restaurant-and-menu.md) supplies hours, prices, and pickup
   information. The [audience profiles](context/audience.md) and [experience guide](context/experience.md)
   describe who uses the app and what each screen needs to communicate.
3. Read the [product concepts](design/diagram-gallery.md#02-product-concepts) and [order lifecycle](design/diagram-gallery.md#03-order-lifecycle) first. They define what a cart, submitted attempt and accepted ticket mean, who can act on them and when handoff is complete.
4. Use the [traceability table](design/traceability.md) to find the relevant checks and diagrams for a feature. Checkout recovery and competing staff actions have detailed sequences because the order of decisions affects the outcome. The [design guide](design/README.md) explains those choices and links to the reference class model.

Feature specifications and plans belong under `specs/`. The repository uses GitHub Spec Kit
1.4.6 with its Codex integration and Bash scripts.
