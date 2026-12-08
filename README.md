# Shopify App Template - React Router

This is a template for building a [Shopify app](https://shopify.dev/docs/apps/getting-started) using [React Router](https://reactrouter.com/). It was forked from the [Shopify Remix app template](https://github.com/Shopify/shopify-app-template-remix) and converted to React Router.

Rather than cloning this repo, follow the [Quick Start steps](https://github.com/Shopify/shopify-app-template-react-router#quick-start).

Visit the [`shopify.dev` documentation](https://shopify.dev/docs/api/shopify-app-react-router) for more details on the React Router app package.

## Upgrading from Remix

If you have an existing Remix app that you want to upgrade to React Router, please follow the [upgrade guide](https://github.com/Shopify/shopify-app-template-react-router/wiki/Upgrading-from-Remix). Otherwise, please follow the quick start guide below.

## Quick start

### Prerequisites

Before you begin, you'll need to [download and install the Shopify CLI](https://shopify.dev/docs/apps/tools/cli/getting-started) if you haven't already.

### Setup

```shell
shopify app init --template=https://github.com/Shopify/shopify-app-template-react-router
```

### Local Development

```shell
shopify app dev
```

Press P to open the URL to your app. Once you click install, you can start development.

Local development is powered by [the Shopify CLI](https://shopify.dev/docs/apps/tools/cli). It logs into your account, connects to an app, provides environment variables, updates remote config, creates a tunnel and provides commands to generate extensions.

### Authenticating and querying data

To authenticate and query data you can use the `shopify` const that is exported from `/app/shopify.server.js`:

```js
export async function loader({ request }) {
  const { admin } = await shopify.authenticate.admin(request);

  const response = await admin.graphql(`
    {
      products(first: 25) {
        nodes {
          title
          description
        }
      }
    }`);

  const {
    data: {
      products: { nodes },
    },
  } = await response.json();

  return nodes;
}
```

This template comes pre-configured with examples of:

1. Setting up your Shopify app in [/app/shopify.server.ts](https://github.com/Shopify/shopify-app-template-react-router/blob/main/app/shopify.server.ts)
2. Querying data using Graphql. Please see: [/app/routes/app.\_index.tsx](https://github.com/Shopify/shopify-app-template-react-router/blob/main/app/routes/app._index.tsx).
3. Responding to webhooks. Please see [/app/routes/webhooks.tsx](https://github.com/Shopify/shopify-app-template-react-router/blob/main/app/routes/webhooks.app.uninstalled.tsx).
4. Using metafields, metaobjects, and declarative custom data definitions. Please see [/app/routes/app.\_index.tsx](https://github.com/Shopify/shopify-app-template-react-router/blob/main/app/routes/app._index.tsx) and [shopify.app.toml](https://github.com/Shopify/shopify-app-template-react-router/blob/main/shopify.app.toml).

Please read the [documentation for @shopify/shopify-app-react-router](https://shopify.dev/docs/api/shopify-app-react-router) to see what other API's are available.

## Shopify Dev MCP

This template is configured with the Shopify Dev MCP. This instructs [Cursor](https://cursor.com/), [GitHub Copilot](https://github.com/features/copilot) and [Claude Code](https://claude.com/product/claude-code) and [Google Gemini CLI](https://github.com/google-gemini/gemini-cli) to use the Shopify Dev MCP.

For more information on the Shopify Dev MCP please read [the documentation](https://shopify.dev/docs/apps/build/devmcp).

## Deployment

### Application Storage

This template uses [Prisma](https://www.prisma.io/) to store session data, by default using an [SQLite](https://www.sqlite.org/index.html) database.
The database is defined as a Prisma schema in `prisma/schema.prisma`.

This use of SQLite works in production if your app runs as a single instance.
The database that works best for you depends on the data your app needs and how it is queried.
Here’s a short list of databases providers that provide a free tier to get started:

| Database   | Type             | Hosters                                                                                                                                                                                                                                    |
| ---------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| MySQL      | SQL              | [Digital Ocean](https://www.digitalocean.com/products/managed-databases-mysql), [Planet Scale](https://planetscale.com/), [Amazon Aurora](https://aws.amazon.com/rds/aurora/), [Google Cloud SQL](https://cloud.google.com/sql/docs/mysql) |
| PostgreSQL | SQL              | [Digital Ocean](https://www.digitalocean.com/products/managed-databases-postgresql), [Amazon Aurora](https://aws.amazon.com/rds/aurora/), [Google Cloud SQL](https://cloud.google.com/sql/docs/postgres)                                   |
| Redis      | Key-value        | [Digital Ocean](https://www.digitalocean.com/products/managed-databases-redis), [Amazon MemoryDB](https://aws.amazon.com/memorydb/)                                                                                                        |
| MongoDB    | NoSQL / Document | [Digital Ocean](https://www.digitalocean.com/products/managed-databases-mongodb), [MongoDB Atlas](https://www.mongodb.com/atlas/database)                                                                                                  |

To use one of these, you can use a different [datasource provider](https://www.prisma.io/docs/reference/api-reference/prisma-schema-reference#datasource) in your `schema.prisma` file, or a different [SessionStorage adapter package](https://github.com/Shopify/shopify-api-js/blob/main/packages/shopify-api/docs/guides/session-storage.md).

### Build

Build the app by running the command below with the package manager of your choice:

Using yarn:

```shell
yarn build
```

Using npm:

```shell
npm run build
```

Using pnpm:

```shell
pnpm run build
```

## Hosting

When you're ready to set up your app in production, you can follow [our deployment documentation](https://shopify.dev/docs/apps/launch/deployment) to host it externally. From there, you have a few options:

- [Google Cloud Run](https://shopify.dev/docs/apps/launch/deployment/deploy-to-google-cloud-run): This tutorial is written specifically for this example repo, and is compatible with the extended steps included in the subsequent [**Build your app**](tutorial) in the **Getting started** docs. It is the most detailed tutorial for taking a React Router-based Shopify app and deploying it to production. It includes configuring permissions and secrets, setting up a production database, and even hosting your apps behind a load balancer across multiple regions.
- [Fly.io](https://fly.io/docs/js/shopify/): Leverages the Fly.io CLI to quickly launch Shopify apps to a single machine.
- [Render](https://render.com/docs/deploy-shopify-app): This tutorial guides you through using Docker to deploy and install apps on a Dev store.
- [Manual deployment guide](https://shopify.dev/docs/apps/launch/deployment/deploy-to-hosting-service): This resource provides general guidance on the requirements of deployment including environment variables, secrets, and persistent data.

When you reach the step for [setting up environment variables](https://shopify.dev/docs/apps/deployment/web#set-env-vars), you also need to set the variable `NODE_ENV=production`.

## Gotchas / Troubleshooting

### Database tables don't exist

If you get an error like:

```
The table `main.Session` does not exist in the current database.
```

Create the database for Prisma. Run the `setup` script in `package.json` using `npm`, `yarn` or `pnpm`.

### Navigating/redirecting breaks an embedded app

Embedded apps must maintain the user session, which can be tricky inside an iFrame. To avoid issues:

1. Use `Link` from `react-router` or `@shopify/polaris`. Do not use `<a>`.
2. Use `redirect` returned from `authenticate.admin`. Do not use `redirect` from `react-router`
3. Use `useSubmit` from `react-router`.

This only applies if your app is embedded, which it will be by default.

### Webhooks: shop-specific webhook subscriptions aren't updated

If you are registering webhooks in the `afterAuth` hook, using `shopify.registerWebhooks`, you may find that your subscriptions aren't being updated.

Instead of using the `afterAuth` hook declare app-specific webhooks in the `shopify.app.toml` file. This approach is easier since Shopify will automatically sync changes every time you run `deploy` (e.g: `npm run deploy`). Please read these guides to understand more:

1. [app-specific vs shop-specific webhooks](https://shopify.dev/docs/apps/build/webhooks/subscribe#app-specific-subscriptions)
2. [Create a subscription tutorial](https://shopify.dev/docs/apps/build/webhooks/subscribe/get-started?deliveryMethod=https)

If you do need shop-specific webhooks, keep in mind that the package calls `afterAuth` in 2 scenarios:

- After installing the app
- When an access token expires

During normal development, the app won't need to re-authenticate most of the time, so shop-specific subscriptions aren't updated. To force your app to update the subscriptions, uninstall and reinstall the app. Revisiting the app will call the `afterAuth` hook.

### Webhooks: Admin created webhook failing HMAC validation

Webhooks subscriptions created in the [Shopify admin](https://help.shopify.com/en/manual/orders/notifications/webhooks) will fail HMAC validation. This is because the webhook payload is not signed with your app's secret key.

The recommended solution is to use [app-specific webhooks](https://shopify.dev/docs/apps/build/webhooks/subscribe#app-specific-subscriptions) defined in your toml file instead. Test your webhooks by triggering events manually in the Shopify admin(e.g. Updating the product title to trigger a `PRODUCTS_UPDATE`).

### Webhooks: Admin object undefined on webhook events triggered by the CLI

When you trigger a webhook event using the Shopify CLI, the `admin` object will be `undefined`. This is because the CLI triggers an event with a valid, but non-existent, shop. The `admin` object is only available when the webhook is triggered by a shop that has installed the app. This is expected.

Webhooks triggered by the CLI are intended for initial experimentation testing of your webhook configuration. For more information on how to test your webhooks, see the [Shopify CLI documentation](https://shopify.dev/docs/apps/tools/cli/commands#webhook-trigger).

### Incorrect GraphQL Hints

By default the [graphql.vscode-graphql](https://marketplace.visualstudio.com/items?itemName=GraphQL.vscode-graphql) extension for will assume that GraphQL queries or mutations are for the [Shopify Admin API](https://shopify.dev/docs/api/admin). This is a sensible default, but it may not be true if:

1. You use another Shopify API such as the storefront API.
2. You use a third party GraphQL API.

If so, please update [.graphqlrc.ts](https://github.com/Shopify/shopify-app-template-react-router/blob/main/.graphqlrc.ts).

### Using Defer & await for streaming responses

By default the CLI uses a cloudflare tunnel. Unfortunately cloudflare tunnels wait for the Response stream to finish, then sends one chunk. This will not affect production.

To test [streaming using await](https://reactrouter.com/api/components/Await#await) during local development we recommend [localhost based development](https://shopify.dev/docs/apps/build/cli-for-apps/networking-options#localhost-based-development).

### "nbf" claim timestamp check failed

This is because a JWT token is expired. If you are consistently getting this error, it could be that the clock on your machine is not in sync with the server. To fix this ensure you have enabled "Set time and date automatically" in the "Date and Time" settings on your computer.

### Using MongoDB and Prisma

If you choose to use MongoDB with Prisma, there are some gotchas in Prisma's MongoDB support to be aware of. Please see the [Prisma SessionStorage README](https://www.npmjs.com/package/@shopify/shopify-app-session-storage-prisma#mongodb).

### Unable to require(`C:\...\query_engine-windows.dll.node`).

Unable to require(`C:\...\query_engine-windows.dll.node`).
The Prisma engines do not seem to be compatible with your system.

query_engine-windows.dll.node is not a valid Win32 application.

**Fix:** Set the environment variable:

```shell
PRISMA_CLIENT_ENGINE_TYPE=binary
```

This forces Prisma to use the binary engine mode, which runs the query engine as a separate process and can work via emulation on Windows ARM64.

## Resources

React Router:

- [React Router docs](https://reactrouter.com/home)

Shopify:

- [Intro to Shopify apps](https://shopify.dev/docs/apps/getting-started)
- [Shopify App React Router docs](https://shopify.dev/docs/api/shopify-app-react-router)
- [Shopify CLI](https://shopify.dev/docs/apps/tools/cli)
- [Shopify App Bridge](https://shopify.dev/docs/api/app-bridge-library).
- [Polaris Web Components](https://shopify.dev/docs/api/app-home/polaris-web-components).
- [App extensions](https://shopify.dev/docs/apps/app-extensions/list)
- [Shopify Functions](https://shopify.dev/docs/api/functions)

Internationalization:

- [Internationalizing your app](https://shopify.dev/docs/apps/best-practices/internationalization/getting-started)


---

# Assignment 13.4: Trailhead Gear Spec Manager

An embedded Shopify app (React Router, TypeScript, Polaris web components)
that lists the Trailhead Gear products' three specification metafields,
edits them with server-side validation, and creates the metafield
definitions on a store that does not have them.

Status notes in this file are deliberate. Anything under "Evidence
required" has not been checked unless a result or screenshot is attached.

## Run it

Versions the app was built and tested with:

- Node v24.19.0 and npm 11.17.0
- Shopify CLI 5.0.1
- React Router TypeScript template; Polaris types pinned to 1.0.1

Steps (Windows PowerShell 5.1):

1. Install dependencies with the cutoff used for this project:

   ```powershell
   npm install --before=2026-11-23
   ```

   `package-lock.json` is committed. Do not run `npm audit fix --force`.

2. Create the session database (Prisma, SQLite) with the template's `setup`
   script from `package.json`:

   ```powershell
   npm run setup
   ```

   The session database and any `.env` file are local only and must not be
   committed.

3. Start the app against the development store:

   ```powershell
   shopify app dev
   ```

   Choose the store when prompted. Press `P` to open the app and approve the
   installation. The app runs embedded in the Shopify admin.

4. Product data comes from the store's own products. In the Trailhead Gear
   development store these were imported from the Trailhead Gear CSV, and the
   specifications are the merchant-owned product metafields `custom.weight`,
   `custom.waterproof_rating` and `custom.materials`. The app stores no
   product data of its own.

### Checks

```powershell
npm run typecheck
npm run lint
npm test
npm run build
```

The unit tests run TypeScript directly with Node's built-in test runner.
They have been run on the Node 24 runtime listed above only. Node 22.12
compatibility has not been verified and is not claimed.

Lint currently reports a warning: TypeScript 5.9.3 is outside the range the
installed `typescript-eslint` parser officially supports.

### Fresh partner store

To check that setup works without manual preparation:

1. Create a new development store.
2. Import only the Trailhead Gear products CSV. Do not create any
   metafield definitions by hand.
3. Install the Trailhead Gear theme from the theme repository if the theme
   checks below are wanted.
4. Run `shopify app dev` against that store and install the app.
5. Open the app. The home page creates any missing definitions (never any
   values). Check Settings, Custom data, Products for the three definitions.
6. Edit a product, save it, and confirm the values on the theme's product
   page, product card and weight stat.

## App decisions

### 1. Routes and server responsibilities

- `/app`: the authenticated loader first runs definition setup, then reads a
  page of ten products with their three specification metafields.
- `/app/products/:id`: the authenticated loader runs definition setup, then
  reads the selected product and the current definition constraints.
- `/app/products/:id`: the authenticated action reads the submitted form,
  re-reads the definitions and the product from Shopify, validates, and
  performs the writes with GraphQL variables.
- Every loader and action calls `authenticate.admin(request)` before it
  accesses product data or processes a submitted value.
- The template's authentication and webhook routes are kept. Only the demo
  pages and navigation were removed.
- Setup runs on the authenticated server in the two loaders. The action only
  reads definitions and never creates them.

### 2. Scopes

Declared: `write_products` only. No customer, order or theme access is
requested.

Not yet verified against the current reference pages: that `write_products`
alone covers reading product metafield definitions, creating them, and
`metafieldsSet`/`metafieldsDelete` on products. Until that check is recorded,
the scope mapping is unconfirmed. If setup reports an access error, add the
scope that error names and re-approve the app.

### 3. Missing specifications

The badge concerns `custom.weight`, `custom.waterproof_rating` and
`custom.materials`. `custom.size_chart` is not required.

Presence mirrors the Assignment 13.3 Liquid checks: `weight.value != blank`,
`rating.value != blank`, `materials.value != blank`. This is implemented on
the stored value (`missingSpecsFromRaw`), so an empty materials list counts
as missing and a rating that is no longer one of the current choices still
counts as present. Such a rating is shown as "(not a current choice)" and is
different from an absent rating. Rows whose stored weight or materials
cannot be decoded show "Specs need review" and never crash the table.

### 4. Form inputs and server validation

- Product identity comes from the route and is validated on the server.
- Allowed fields: `weightValue`, `weightUnit`, `rating`, `materials`.
  Unexpected fields and duplicate scalar fields are rejected.
- Weight needs a positive finite number and a supported unit, and is compared
  with the definition's minimum and maximum in grams. A completely empty
  weight requests removal; a partial weight is refused.
- Rating choices are read from the live Shopify definition on every
  submission and used for both the select and the server check. There is no
  second list in the app.
- If a product's stored rating is not one of the current choices, the select
  offers "Keep current". Choosing it leaves the stored value untouched;
  nothing is silently rewritten. The server checks the stored value itself
  before honouring this.
- Materials are trimmed, blanks and exact duplicates are dropped, with
  application limits of 20 entries and 100 characters each (application
  limits, not Shopify's).
- Owner, namespace, type and choices from the browser are never used. The
  server fixes them.
- Refusals keep the submitted input, show errors beneath the relevant
  control, and never show the success toast.

Saving and removal: all non-empty values go in a single `metafieldsSet`
call in namespace `custom`. A cleared field is removed with a separate
`metafieldsDelete` call, because a blank or null value is not a deletion.
This is a deliberate departure from a literal reading of "one write": the
single `metafieldsSet` rule is kept for every value that is stored, and the
removal needs its own mutation. If both are needed, the set runs first. If
the removal then fails, the result is reported as a partial failure with no
success toast, and the form keeps the submitted input.

This reasoning rests on the documented behaviour of those two mutations as
understood when written; it has not been confirmed against the live API in
this repository. See "Evidence required".

### 5. Setup on another store

On each load of `/app` and `/app/products/:id` the app reads the three
PRODUCT definitions in namespace `custom`:

- Missing definitions are created to match Assignment 13.3: `weight` (type
  `weight`, minimum 1 g, maximum 50 kg), `waterproof_rating` (type
  `single_line_text_field`, the four original choices) and `materials` (type
  `list.single_line_text_field`), each with storefront access `PUBLIC_READ`.
- Existing definitions are never changed. If one has an incompatible type or
  unusable validations, the home page lists the problem and editing is
  blocked.
- Runs are safe to repeat. Concurrent runs in one server process share one
  in-flight run. If a create fails because the definition already exists,
  the definitions are read again and verified; any other error is reported.
- Setup creates definitions only, never specification values.
- If setup is unavailable, the home page shows the actionable problems and
  disables the product picker and table; the edit page shows them and hides
  the form.

### 6. Pagination and query cost

- Ten products per page. Forward uses `first: 10` with the previous page's
  `endCursor` as `after`; backward uses `last: 10` with the current page's
  `startCursor` as `before`. The first page has no cursor.
- Incompatible or malformed pagination parameters return a 400.
- `hasNextPage`, `hasPreviousPage`, `startCursor` and `endCursor` are
  returned and connected to the table's next and previous events.
- The catalogue is never loaded to paginate or filter in memory.
- Query cost: each GraphQL response's `extensions.cost` is written to the
  server log under "Spec Manager query cost". Nothing is estimated. The
  measured values are recorded under "Evidence required".

### 7. Data ownership

Specs live in merchant-owned `custom` metafields because the theme and the
merchant use them outside this app. The app does not duplicate them in
app-owned metafields or a database. The template's server-side session
database holds app sessions only. Tokens, `.env` files, session databases
and database journals are never committed.

### 8. What automated checks cannot prove

Typecheck verifies supported component properties and TypeScript usage.
Lint checks the configured code-quality rules. Unit tests verify validation,
decoding, the write plan, error mapping and definition setup against a fake
Shopify client. The route actions themselves need a real Shopify session and
are not unit tested.

These checks do not establish that installation, permissions, embedded
navigation, resource picker behaviour, the save bar, toast timing, the real
deletion behaviour, or theme rendering work. Those are verified manually in
the Shopify admin (below).

## Dependency review

Not finished. These are the findings so far, not a clean bill of health:

- npm reported 50 vulnerabilities at install. They have not yet been
  reviewed one by one, and no `npm audit fix --force` or blanket upgrade was
  run. Record each unresolved finding here after review.
- npm reported five packages with install scripts that are not covered by
  `allowScripts`. Only `@parcel/watcher` 2.6.0 (a native file-watching
  module whose install script runs `node scripts/build-from-source.js`) has
  been identified so far. The other four are not yet listed. Do not approve
  all scripts at once.
- The lint warning about TypeScript 5.9.3 and `typescript-eslint` is
  informational.

## Evidence

Observed so far (screenshots and logs are in the separate work folder and
are not part of this pull request unless attached):

- Home page one and last page screenshots.
- Backward navigation and cancelling the resource picker worked.
- A deliberately broken negative-weight validator made its test fail, then
  was restored.
- A misspelt Polaris prop (`tonee` on `s-badge`) failed typecheck and
  suggested `tone`, then was restored.
- A misspelt query field (`titlle`) failed at runtime with "Field 'titlle'
  doesn't exist on type 'Product'", then was restored.

Evidence required (not yet checked):

- Successful save and the success toast.
- A refused value beneath its field, with the input retained.
- A cleared spec actually removed, including what Shopify returns from the
  removal call.
- The saved value on the theme product page, product card and weight stat.
- A choice changed in the live definition, followed by both the select and
  the server check.
- The Ridgeline Rain Jacket ("10,000 mm") opened and saved without losing
  its stored rating.
- A fresh partner store with only the Trailhead Gear CSV imported: setup,
  save, theme display, partner screenshot.
- The built app started with dummy environment keys: an unauthenticated GET
  and POST to the edit route, with status, body and no product data.
- Query cost log lines for the home page and edit page.
- The save bar appearing on change and the save button not allowing a
  duplicate submission.
- Final `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`
  output.

## Validation test cases

Implemented in `app/lib/spec-manager/*.test.ts`. Results come from running
`npm test`; they are not asserted in this file.

### Weight

- Accept a positive finite number with a supported unit.
- Accept equivalent valid weights expressed in different supported units.
- Accept the definition's exact minimum and maximum.
- Reject values below the minimum and above the maximum.
- Reject -60 g, zero, NaN, Infinity and non-numeric text.
- Reject an unknown unit, and a number without a unit.
- Treat an empty number with the form's default unit as removal.
- Never convert an empty numeric string to zero.

### Waterproof rating

- Accept a value from the supplied definition choices.
- Reject a value not in the supplied choices.
- Treat an empty value as removal.
- When supplied choices change, accept the new choice and reject the removed
  choice without changing validator code.

### Materials

- Trim each entry, remove blanks, and remove exact duplicates preserving
  first-entry order and casing.
- Reject entries or lists exceeding the documented limits.
- Treat a list with no remaining entries as removal.

### Request shape

- Reject unexpected submitted fields, duplicate scalar fields, file uploads
  where text is expected, and malformed materials input.
- Never accept an owner, namespace, metafield type or choices from the
  browser.

### Stored values, setup and writes

- Decode uppercase weight units, absent values and malformed JSON.
- Presence follows the Liquid rules; an outdated rating is not an absent one.
- Setup creates only what is missing, leaves existing definitions, explains
  incompatible ones, re-reads after an already-exists conflict, and does not
  treat other errors as success.
- One `metafieldsSet` for stored values, a separate `metafieldsDelete` only
  for cleared fields that exist, and partial failure reporting.
## Discount decisions — working draft

Status: Proposed decisions before implementation. Not yet tested.

### 1. Discount classes and targets
Use PRODUCT for the kit discount and SHIPPING for free shipping.
Keep both rules in one discount extension:
- cart.lines.discounts.generate.run: kit discount.
- cart.delivery-options.discounts.generate.run: shipping discount.
Do not request the ORDER class.

### 2. Input queries
Final field-by-field queries will be documented after checking the
generated schema and target inputs. Request only fields the code reads.
Do not request product descriptions, images, tags or collections.

### 3. Business-rule decisions
- Count distinct, exact productType values from the configured main-gear list.
- Quantities and separate variants of the same type do not add kinds.
- Accessories never count as a kind or receive the kit discount.
- Apply one selected tier to every eligible main-gear line.
- Proposed shipping threshold: merchandise subtotal BEFORE the kit discount,
  excluding shipping and taxes. Confirm the input field semantics first.
- Exactly R2500 qualifies; R2499.99 does not.
- Exactly 10 kg qualifies; more than 10 kg does not.
- Count physical accessories towards shipping weight.
- Multiply each physical variant's weight by its cart-line quantity.
- Convert each weight using its declared unit.
- Non-shipping items contribute no shipping weight.
- Unknown or invalid physical weight means no free shipping, not zero weight.
- Discount shipping options only; leave pickup unchanged.
- Restrict the configured rand threshold to ZAR carts.
- Empty carts return no operations.

Gift-card purchase value and mixed delivery-group handling still need
explicit decisions after inspecting the available input fields.

### 4. Tests before implementation
Create the complete test-cart table before custom function code.
Cover distinct kinds, accessories, empty carts, threshold boundaries,
weight boundaries, quantities, all four weight units, pickup,
non-variant merchandise and invalid configuration.
Every decision must have a test.

### 5. Merchant configuration
Proposed discount metafield:
namespace: $app:kit-deal
key: configuration
type: json

Proposed value:
{
  "mainGearTypes": ["Jacket", "Tent", "Boots", "Pack"],
  "tiers": [
    { "minimumKinds": 2, "percentage": 5 },
    { "minimumKinds": 3, "percentage": 10 }
  ],
  "shipping": {
    "minimumSubtotal": 2500,
    "maximumWeightGrams": 10000,
    "currencyCode": "ZAR"
  }
}

The numbers and type list belong in configuration, not function code.
Merchant changes will go through an authorised app operation.
Configuration access details must be verified before implementation.

### 6. Invalid configuration
Fail closed: missing, malformed or invalid configuration disables both rules.
Return no operations successfully; never fall back to promotional defaults.
Use one pure validation function shared by both targets.
Reject unknown fields, empty type lists, duplicate types, invalid tiers,
non-numeric values, non-finite values, percentages outside 0–100,
negative thresholds and negative weight limits.
Never log customer data or credentials.
Keep diagnostic logging concise.

### 7. Other discounts
Proposed combinesWith:
productDiscounts: false
orderDiscounts: false
shippingDiscounts: false

Both savings belong to this single discount.
Do not stack this promotion with separate discounts.
When discounts cannot combine, checkout selects the best eligible
discount or combination. Verify the actual customer message in checkout.

### Evidence still required
Unchanged-template first commit; completed decisions and test-cart table;
passing tests, lint and typecheck; six checkout cases;
10% to 15% configuration change without deployment;
bad-configuration successful run; replay; four intentional failure checks.


### Resolved gaps and required test carts

The shipping threshold uses merchandise value before the kit discount,
excluding gift-card purchases, shipping and taxes. Digital merchandise
can contribute value but contributes no physical weight.

For mixed pickup/shipping carts, use the whole cart's qualifying value
and all physical-item weight. Only SHIPPING delivery options receive
free shipping. Pickup options remain unchanged.

Unknown merchandise prevents free shipping because its physical weight
cannot be established safely. Known main-gear variants can still receive
the kit discount. Invalid configuration disables both rules.

These decisions supersede the open questions in the initial draft.
Fixtures below use synthetic prices and weights, not assumed CSV values.
Unless specified, use valid configuration, ZAR and a shipping option.

| Test cart or condition | Kit result | Shipping result |
|---|---|---|
| Empty cart | None | None |
| One Jacket, R300 | None | None |
| Three Jackets across multiple lines, R300 | None | None |
| Jacket + Tent, R1000, 5 kg | 5% on main gear | None |
| Jacket + Boots + Pack + Accessory, R2000 | 10% on main gear; accessory unchanged | None |
| All four main types, R2000 | 10% on main gear | None |
| Accessories only, R300, 1 kg | None | None |
| Accessories only, R2500, 1 kg | None | Free |
| R2499.99, 1 kg | Depends on kinds | None |
| R2500 before kit discount, 1 kg | Depends on kinds | Free even if kit reduces value below R2500 |
| R2500, exactly 10000 g | Depends on kinds | Free |
| R2500, 10000.01 g | Depends on kinds | None |
| Family Cabin Tent 9500 g + Boots 1000 g, R2500 | 5% | None |
| One kind, quantity 2, each 6000 g, R2500 | None | None |
| R2500, 10 KILOGRAMS | Depends on kinds | Free |
| R2500, 11 KILOGRAMS | Depends on kinds | None |
| R2500, 400 OUNCES | Depends on kinds | None |
| R2500, 23 POUNDS | Depends on kinds | None |
| R2500, 100 OUNCES | Depends on kinds | Free |
| R2500, 10 POUNDS | Depends on kinds | Free |
| R300 supplied as a string, 1 kg | Depends on kinds | None |
| R2500, physical weight null, negative or non-finite | Depends on kinds | None |
| R2500, unknown weight unit | Depends on kinds | None |
| Non-shipping digital map with null weight | No extra kind | Adds value, adds no weight |
| Gift card R2500 + physical item R300 | Depends on physical kinds | None |
| Pickup option only | Depends on kinds | None |
| Mixed pickup and shipping options, qualifying cart | Depends on kinds | Shipping options only |
| Non-variant merchandise | Do not count or target it | None |
| Non-ZAR cart | None | None |
| Three kinds with configured upper tier 15% | 15% on main gear | Normal shipping rules |
| Missing configuration | None | None |
| Malformed JSON configuration | None | None |
| Percentage 150 | None | None |
| Weight limit "ten" | None | None |
| Negative configured weight limit | None | None |
| Empty main-gear type list | None | None |
| Unknown configuration field | None | None |
| Duplicate types or invalid tier ordering | None | None |

Each "depends on kinds" row will receive an explicit cart and percentage
when converted into executable fixtures. No claimed test passes yet.

### Input-query field plan

Both targets:
- discount.discountClasses: check that the required class is enabled.
- discount.metafield(namespace: "$app:kit-deal", key: "configuration")
  { jsonValue }: read this discount's merchant settings.

Product target:
- cart.lines.id: target eligible cart lines.
- cart.lines.merchandise.__typename: safely distinguish variants.
- ProductVariant.product.productType: count distinct configured gear types.
- ProductVariant.product.isGiftCard: never count or discount gift cards.
- cart.cost.subtotalAmount.currencyCode: match the configured currency.
No quantities are needed for counting kinds.

Shipping target:
- cart.lines.quantity: multiply variant weight by quantity.
- cart.lines.cost.subtotalAmount.amount: sum pre-discount merchandise value.
- cart.lines.cost.subtotalAmount.currencyCode: verify line currency.
- cart.lines.merchandise.__typename: detect unsupported merchandise.
- ProductVariant.requiresShipping: exclude digital weight.
- ProductVariant.weight and weightUnit: calculate physical weight in grams.
- ProductVariant.product.isGiftCard: exclude gift-card purchase value.
- cart.deliveryGroups.id: identify delivery targets.
- cart.deliveryGroups.deliveryOptions.deliveryMethodType: distinguish shipping
  from pickup. Final target granularity must be checked against the output
  schema before implementation so pickup cannot receive the discount.

Do not use cart-level subtotal as a substitute for pre-product-discount
line subtotals. The generated schema explicitly describes line
subtotalAmount as the cost before item discounts.

Asking for "everything" would add unused titles, vendor, handles,
collection membership, metafields and other selections. These increase
query bytes, input payload and processing; some selections also carry
schema cost or scaling limits. GraphQL requires explicit selections.
Measure the final queries rather than inventing a cost estimate.

Configuration ownership:
The discount owns the JSON metafield. The app writes its reserved namespace.
An authorised merchant changes settings through the app, not function code.
The proposed basic UI is optional; required changes use the app's
authenticated administration workflow.

Validation policy:
Reject unknown keys at every level. Zero percentages and zero limits are
valid disabling/boundary values; output logic must not emit a 0% candidate.
Tier minimums must be positive increasing integers within the type count.
Tier percentages must be non-decreasing and within 0–100.
Conversion constants and validation bounds are not promotional settings.

### Final query refinement
Shipping targets individual deliveryOption handles, as supported by the
generated schema. Request deliveryOptions.handle and deliveryMethodType.
Do not request deliveryGroups.id: the implementation does not use it.
No ORDER-class calculation remains in the customised product target.
The shipping percentage of 100 means "free shipping"; it is not a
merchant-configurable kit tier or eligibility threshold.
