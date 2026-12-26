# Twiggy Genie

Order food from any AI assistant, over MCP. Built for India AI Open Round 2 (AI Engineer, Build).

Three pieces in one Next.js app:
- **Twiggy Commerce API**: restaurants, menus, carts, orders and an order-status simulator, seeded from the provided dataset.
- **Twiggy MCP server** at `/mcp` (Streamable HTTP, bearer token per user).
- **Genie**: Twiggy's own chat agent on the same MCP tools.

Live: https://twiggy-genie-eosin-delta.vercel.app (MCP at `/mcp`). It runs on the provided dataset (120 restaurants, 3,000 dishes).

Design notes: [ARCHITECTURE.md](ARCHITECTURE.md).

## Feature status

| Area | Status |
|---|---|
| M1 Auth and profile (sign up, log in, diet, allergens, budget, address) | Done (day 1) |
| Test token endpoint `POST /api/eval/token` | Done (day 1) |
| Dataset seed script | Done; live database holds the full dataset |
| M2 Commerce API (search, ETA, carts, order lifecycle) | Done (day 2), tested locally and live |
| M3 MCP server (8 tools, confirmation id flow) | Done (day 3), tested with MCP Inspector and live |
| M4 Genie agent, M5 guardrails in code | Done (day 4), order flow checked in the browser with Gemini on sample data |
| M6 Evals | Done: 30 intents, results below |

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

## Evaluation

`npm run eval` runs the first 30 sample intents through Genie against a locally seeded database
(the dataset files go in `data/dataset`, which is not committed). Violations are judged from the
dataset file itself, not by the app's own guardrail code.

| Metric | Result |
|---|---|
| Intents run | 30 |
| Task success | 27/30 (90%) |
| Constraint violations | 0 |
| Avg tool calls | 2.8 |
| Latency per intent | median 8.6s, max 50.4s |
| Avg tokens per intent | 7942 in, 110 out |
| Cost per intent (paid-tier price) | $0.00266 |
| Models used | gemini-flash-lite-latest |

The 3 failures are requests the dataset cannot satisfy: no open restaurant in Delhi or Pune
serves biryani (#15, #29), and Mumbai has no vegetarian dessert under Rs 150 (#20). Genie says
so and offers something else. The score counts them as failures anyway.

The first run scored 23/30 ([details](evals/results-first-run.md)). The difference: Genie now asks
one question for a vague request, and acts without asking when the request names a food or need.

## Test logins

Public demo account on the live site: `demo@twiggy.test` / `twiggy-demo-2026`
(vegetarian, peanut allergy, Bengaluru, budget Rs 500). It is shared, so its cart may not be empty.
`npx tsx --env-file=.env scripts/demo-user.ts` creates or resets it.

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
| Dec 26 | Claude Code | Real dataset fit, search fixes, eval script and runs | |
