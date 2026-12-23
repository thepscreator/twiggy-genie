# Twiggy Genie

Order food from any AI assistant, over MCP. Built for India AI Open Round 2 (AI Engineer, Build).

Three pieces in one Next.js app:
- **Twiggy Commerce API**: restaurants, menus, carts, orders and an order-status simulator, seeded from the provided dataset.
- **Twiggy MCP server** at `/mcp` (Streamable HTTP, bearer token per user).
- **Genie**: Twiggy's own chat agent on the same MCP tools.

## Feature status

| Area | Status |
|---|---|
| M1 Auth and profile (sign up, log in, diet, allergens, budget, address) | Done (day 1) |
| Test token endpoint `POST /api/eval/token` | Done (day 1) |
| Dataset seed script | Done (day 1), field mapping to confirm against the dataset README |
| M2 Commerce API (search, ETA, carts, order lifecycle) | Planned day 2 |
| M3 MCP server (8 tools, confirmation id flow) | Planned day 3 |
| M4 Genie agent, M5 guardrails in code | Planned day 4 |
| M6 Evals | Planned day 5 |

## Run locally

```bash
cp .env.example .env          # fill in DATABASE_URL, DIRECT_URL, SESSION_SECRET
npm install
npx prisma migrate deploy
npm run db:seed -- data/dataset   # folder with restaurants.json and dishes.json
npm run dev
```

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
