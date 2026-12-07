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

Implementation plan recorded before custom route changes.
Items marked for verification are not claimed complete.
## App decisions

### 1. Routes and server responsibilities

- /app: authenticated loader reads a page of ten products, their three
  specification metafields, pagination information and required definitions.
- /app/products/:id: authenticated loader reads the selected product,
  its existing specifications and the definitions used by the form.
- /app/products/:id: authenticated action reads the submitted form,
  obtains current definition constraints, validates the submission and
  performs the permitted writes using GraphQL variables.
- Every loader and action calls authenticate.admin(request) before
  accessing product data or processing submitted values.
- Keep the template's authentication and required webhook routes.
  Remove demo pages and demo navigation only.
- Definition setup runs on the authenticated server before editing is
  enabled. Confirm its exact placement before implementing routes.

### 2. Scopes

Provisional minimum: read_products and write_products.

Map product reads, definition reads, specification writes and definition
creation to the scopes listed on their current API reference pages.
Remove redundant scopes where the documented write scope covers reads.
Do not request unrelated customer, order or theme access.

Do not finalise shopify.app.toml until this mapping is verified.

### 3. Missing specifications

The badge concerns custom.weight, custom.waterproof_rating and
custom.materials. It does not require custom.size_chart.

A product has complete specs only when all three contain usable values
according to the same presence rules used by the Assignment 13.3 theme.

Confirm the theme's Liquid checks before implementing this predicate.
Missing, empty and malformed data must not crash the product table.

### 4. Form inputs and server validation

- Product identity comes from the route and is validated on the server.
- Define an explicit allowlist of submitted fields. Reject unexpected
  business fields and duplicate scalar fields.
- Weight consists of a number and a supported unit. Reject non-finite,
  zero and negative values, unknown units and values outside the
  definition's limits, comparing bounds in a common unit.
- Permit an entirely empty weight as a request to remove that metafield.
  Reject a partially completed weight.
- Read waterproof rating choices from the current Shopify definition.
  Use those choices for both the select and the server validator.
  Never maintain a second hard-coded list.
- An empty rating requests removal.
- Materials are a list of strings. Trim entries, drop blanks and
  duplicates, and enforce documented application limits alongside any
  definition constraints. Record exact limits before implementation.
- An empty materials list requests removal.
- Keep the validator independent of Shopify: pass current constraints
  into a pure function so it can be unit tested.
- Use variables for all values sent to GraphQL.
- Map validation errors and Shopify userErrors to their fields.
  Preserve submitted values on refusal.
- Only show a success toast after all required writes succeed.

Deletion API behaviour and the assignment's single-metafieldsSet
requirement must be reconciled against the current reference before
writing the save action. Do not assume blank or null deletes a metafield.

### 5. Setup on another store

Create missing PRODUCT definitions for custom.weight,
custom.waterproof_rating and custom.materials.

Match the actual Assignment 13.3 definitions: type, validations and
storefront access. Read and record the exact settings before coding.

Leave existing definitions unchanged. If existing definitions are
incompatible with the app, explain the problem rather than silently
overwriting them.

After a concurrent create conflict, re-read the definition and verify it
exists in a usable form. Do not treat every create error as success.

Show actionable setup errors on the home page and block editing when
required setup is unavailable.

Create definitions only. Never populate sample product specifications.

### 6. Pagination and query cost

Load ten products per page.

- Forward: first: 10 with the previous page's endCursor as after.
- Backward: last: 10 with the current page's startCursor as before.
- Initial page: first: 10 without a cursor.
- Reject incompatible or malformed pagination parameters.
- Return hasNextPage, hasPreviousPage, startCursor and endCursor.
- Connect navigation to the table's nextpage and previouspage events.
- Never load the entire catalogue to paginate or filter in memory.
- Capture actual requested and actual query costs from API responses;
  do not invent a fixed cost.

### 7. Data ownership

Product specs belong in merchant-owned custom metafields because the
theme and merchant use them outside this app.

Do not duplicate product specs in app-owned metafields or a database.
Do not introduce app-owned metafields without a concrete requirement.

Keep app sessions in the template's server-side session database.
Keep private app-only data in a database if such data becomes necessary.

Never commit tokens, .env files, session databases or database journals.

### 8. What automated checks cannot prove

Typecheck verifies supported component properties and TypeScript usage.
Lint checks configured code-quality rules.
Unit tests verify validation and other isolated logic.

These do not establish that installation, permissions, embedded
navigation, resource picker cancellation, save-bar behaviour, toast
timing or theme rendering work.

Verify those manually inside the Shopify admin.

Also verify:
- Next and previous navigation across at least three product pages.
- Invalid input retains its value and shows a field-level error.
- Repeated save clicks cannot cause duplicate submissions.
- Clearing fields removes metafields rather than saving blanks.
- A definition choice changed in admin updates both UI and validation.
- Another person's fresh development store installs and works without
  manually created definitions.
- An unauthenticated GET and POST return no product data.
- Theme product page, product card and weight stat reflect saved values.

## Evidence checklist

Do not mark these complete until the output or screenshot exists.

- Home page, page one, page three and cancelled resource picker.
- Successful save and toast.
- Saved spec on theme product page, card and stat.
- Field-level refusal with input retained.
- Partner's fresh-store screenshot and reproduction steps.
- Tests covering an invalid rating and negative weight.
- Definition-choice change followed by both UI and server.
- Misspelt Polaris prop causing typecheck failure, then restored.
- Misspelt query field causing a visible/logged failure, then restored.
- Broken negative-weight validation causing a test failure, then restored.
- Unauthenticated GET and POST against a built app using dummy keys.
- Final clean typecheck, lint and test results.

## Validation test cases

These are planned tests, not passing results.

### Weight
- Accept a positive finite number with a supported unit.
- Accept equivalent valid weights expressed in different supported units.
- Accept the definition's exact minimum and maximum.
- Reject values below the minimum and above the maximum.
- Reject -60 g, zero, NaN, Infinity and non-numeric text.
- Reject an unknown unit.
- Reject a number without a unit.
- Treat an empty number with the form's default unit as removal.
- Never convert an empty numeric string to zero.

### Waterproof rating
- Accept a value from the supplied definition choices.
- Reject a value not in the supplied choices.
- Treat an empty value as removal.
- When supplied choices change, accept the new choice and reject the
  removed choice without changing validator code.

### Materials
- Trim each entry.
- Remove blank entries.
- Remove exact duplicates after trimming, preserving first-entry order.
- Preserve meaningful casing rather than silently rewriting names.
- Reject entries or lists exceeding the documented limits.
- Treat a list with no remaining entries as removal.

### Request shape
- Reject unexpected submitted business fields.
- Reject duplicate scalar fields.
- Reject file uploads where text is expected.
- Reject malformed materials input.
- Validate the route product ID separately from editable form data.
- Never accept an owner ID, namespace, metafield type or validation
  choices supplied by the browser as authoritative.

### Action integration
- Authenticate before reading product data or processing the form.
- Invalid input triggers no write calls.
- A refused submission retains the merchant's input.
- Map Shopify userErrors to the appropriate field where possible.
- Show non-field errors without claiming success.
- Only report success after every required write succeeds.
- Verify empty-field deletion against the actual API, not just mocks.