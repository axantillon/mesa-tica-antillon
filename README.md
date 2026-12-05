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
read the local sign-ins privately. Open [the staff queue](http://127.0.0.1:3000/staff).
Sign in and out with each account. Before the first sale, stop and restart `npm run dev` against
the same file. Reopen the menu and sign in with each account again. Select **All** and check for
**No orders in All** alongside a current **Last checked** time.

Use `npm run db:init` to validate an existing installation, including after an interrupted setup.
If it fails, run `npm run db:status` to identify the configured path and storage problem.
Restore the original file or mount before retrying. Reserve `--new` for a deliberate new
installation at an unused filename.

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
includes the [alternate listener and storage setup](specs/004-restaurant-operations/quickstart.md#nondefault-configuration-and-populated-repeat--fr-01-fr-02-fr-05--sc-01-sc-05).

## Operate a shift

On the installation shell, set availability by dish ID.

```sh
npm run menu:availability -- chicken-casado sold-out
npm run menu:availability -- chicken-casado available
```

Look for **Chicken casado — sold out** or **Chicken casado — available**. Use a
[dish ID from the command reference](specs/004-restaurant-operations/contracts/operations.md#change-availability)
and one of the two states to correct invalid input. If the command cannot confirm the write, use
`npm run db:status` to check the storage, then retry the same setting. Already accepted meals
retain their agreed terms.

Run the [operator shift check](specs/004-restaurant-operations/quickstart.md#operator-shift-check)
after an outage. Reconcile the original ticket and its private progress. Use a distinct checkout
and a fresh authorized **All** read started after its receipt to verify new kitchen acceptance.

## Deploy to Railway

Connect the selected revision to one Railway service with one instance in one region. The
[Dockerfile](Dockerfile) pins Node.js 24.18.0, runs `npm ci` and `npm run build`, and starts
with `npm start`. Attach one persistent volume at `/data` and set `MESA_DB_PATH=/data/mesa.sqlite`.
Set `MESA_HOST=0.0.0.0`, use Railway's assigned `PORT`, and target that port in Public Networking.
Generate the public domain and set `MESA_PUBLIC_ORIGIN` to the matching HTTPS origin. Leave
**Healthcheck Path** unset so the diagnostic listener can start before the first setup.

The Railway operator needs access to deploy and configure the service, attach the volume,
configure the domain and use Railway SSH with a registered key. In the running container,
follow the [one-time setup and verification procedure](specs/004-restaurant-operations/quickstart.md#5-verify-actual-railway-https-restart-and-redeploy)
to check the mount, supply the two passwords privately, initialize the database, and verify
the data path and schema. That procedure also covers HTTPS sign-in and separate Restart and Redeploy drills.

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
