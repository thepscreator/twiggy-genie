# Twiggy Genie

Order food from any AI assistant, over MCP. Built for India AI Open Round 2 (AI Engineer, Build).

Three pieces in one Next.js app:
- **Twiggy Commerce API**: restaurants, menus, carts, orders and an order-status simulator, seeded from the provided dataset.
- **Twiggy MCP server** at `/mcp` (Streamable HTTP, bearer token per user).
- **Genie**: Twiggy's own chat agent on the same MCP tools.

Live: https://twiggy-genie-eosin-delta.vercel.app (MCP at `/mcp`). It currently holds sample data only.

Design notes: [ARCHITECTURE.md](ARCHITECTURE.md).

## Feature status

| Area | Status |
|---|---|
| M1 Auth and profile (sign up, log in, diet, allergens, budget, address) | Done (day 1) |
| Test token endpoint `POST /api/eval/token` | Done (day 1) |
| Dataset seed script | Done (day 1), field mapping to confirm against the dataset README |
| M2 Commerce API (search, ETA, carts, order lifecycle) | Done (day 2), tested on sample data; real dataset pending |
| M3 MCP server (8 tools, confirmation id flow) | Done (day 3), tested with MCP Inspector on sample data |
| M4 Genie agent, M5 guardrails in code | Done (day 4), order flow checked in the browser with Gemini on sample data |
| M6 Evals | Planned day 5 |

## Connect over MCP

Endpoint: `https://<your-app>/mcp` (Streamable HTTP, `Authorization: Bearer <token>`).

Tools: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`.

MCP Inspector:

```bash
npx @modelcontextprotocol/inspector --cli https://<your-app>/mcp --transport http \
  --header "Authorization: Bearer <token>" --method tools/list
```

## Run locally

```bash
cp .env.example .env          # fill in DATABASE_URL, DIRECT_URL, SESSION_SECRET
npm install
npx prisma migrate deploy
npm run db:seed -- data/dataset   # folder with restaurants.json and dishes.json
npm run dev
```

## Commerce API

All routes need a session cookie or `Authorization: Bearer <token>`.

| Route | Does |
|---|---|
| `GET /api/restaurants` | Search: `query`, `cuisine`, `vegOnly`, `maxPrice`, `minRating`, `maxEtaMinutes` |
| `GET /api/restaurants/:id/menu` | Dishes safe for your diet and allergies |
| `GET /api/cart`, `POST /api/cart` | View cart; add `{dishId, quantity, replaceCart}` |
| `POST /api/orders/preview` | Summary and a confirmation id (valid 5 minutes) |
| `POST /api/orders` | Place with `{confirmationId, confirmLargeOrder}` |
| `GET /api/orders/:id`, `POST /api/orders/:id/cancel` | Track; cancel before cooking starts |

`npm test` runs the rule tests, plus the order flow tests when `DATABASE_URL` points to a local database.

## Getting a test token

```bash
curl -X POST https://<your-app>/api/eval/token \
  -H 'content-type: application/json' \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
# -> {"token":"twg_..."}  use as  Authorization: Bearer twg_...
```

Logged-in users can also create a token on their profile page.

## Test logins

To be added after deployment.

## AI usage log

| Date | Tool | What it helped with | What I checked or changed |
|---|---|---|---|
| Dec 22 | Claude | Project setup, Prisma schema, auth routes, seed script | |
| Dec 23 | Claude Code | Commerce services, guardrail rules, order confirmation flow, REST routes, tests | |
| Dec 23 | Claude Code | MCP server with 8 typed tools, client test, Inspector check | |
| Dec 23 | Claude Code | Genie agent, confirmation gate, chat page with cart panel, tests | |
| Dec 26 | Claude Code | Live Gemini test, model fallback for overload errors, safe re-seeding | |
| Dec 26 | Claude Code | Supabase and Vercel setup, row level security, live MCP checks | |
| Dec 26 | Claude Code | ARCHITECTURE.md, daily database ping | |
