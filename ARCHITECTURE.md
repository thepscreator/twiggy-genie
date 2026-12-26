# Architecture

One Next.js 15 app on Vercel (Mumbai), one Postgres database on Supabase (Mumbai).

```mermaid
flowchart LR
  Browser[Web app: chat, cart panel, profile]
  Client[MCP client: Claude Desktop, Cursor, Inspector]
  Browser -->|session cookie| Chat[/api/chat: Genie agent/]
  Browser -->|session cookie| REST[/api: REST routes/]
  Client -->|bearer token| MCP[/mcp: Streamable HTTP/]
  Chat -->|in-memory MCP| Tools[8 MCP tools]
  MCP --> Tools
  Chat <--> Gemini[Gemini]
  Tools --> Services[src/lib: catalog, cart, orders, guardrails]
  REST --> Services
  Services --> DB[(Postgres)]
```

## One service layer

REST routes, MCP tools and Genie all call the same functions in `src/lib`, so a rule written
once applies to all three. Genie has no private path: it connects to the MCP server in memory
and sees the same 8 tools as an outside assistant.

| File | Job |
|---|---|
| `catalog.ts` | Search and menus, filtered by the user's diet and allergies |
| `cart.ts` | One cart per user, one restaurant at a time |
| `orders.ts` | Preview, place, track, cancel |
| `guardrails.ts` | Allergen and diet checks, large-order limit |
| `mcp.ts` | Tool definitions with input and output schemas |
| `genie.ts`, `confirmGate.ts` | Agent instructions, model fallback, wait-for-yes rule |

## Data model

```mermaid
erDiagram
  User ||--o{ ApiToken : has
  User ||--o| Cart : has
  User ||--o{ OrderConfirmation : previews
  User ||--o{ Order : places
  Cart ||--o{ CartItem : contains
  Restaurant ||--o{ Dish : serves
  Restaurant ||--o{ Order : receives
```

`CartItem` refers to a dish by id. An `Order` stores a copy of its items and prices, so a later
menu change does not rewrite history.

## Placing an order

```mermaid
sequenceDiagram
  participant U as User
  participant G as Genie
  participant S as Services
  G->>S: preview_order
  S-->>G: summary + confirmation id (5 minutes)
  G->>U: "Place this order?"
  U->>G: yes
  G->>S: place_order(id)
  S->>S: id unused, unexpired, this user's, cart unchanged
  S-->>G: order
```

`place_order` marks the id used in one conditional update inside a transaction. Two calls at
the same moment produce one order, and a failed check does not use up the id.

## Guardrails in code

| Rule | Where |
|---|---|
| Never add an allergen or break the diet | `dishViolation`, at search, menu, add and again at order time |
| Closed restaurants take no orders | add and order time |
| Above Rs 2,000, ask again | `placeOrder`; Genie sets the flag only after a second yes |
| Restaurant text is not an instruction | descriptions are never returned by any tool |
| Wait for yes (Genie) | `confirmGate.ts`: the preview must be from an earlier turn and the last message a yes |
| One user cannot reach another's data | every query is scoped to the user from the cookie or token |

Tokens are stored as SHA-256 hashes, passwords with bcrypt. Row level security is on for every
table, so Supabase's own REST API can read nothing.

## Trade-offs

- **Derived order status.** Status is computed from the order time, so no background worker is
  needed. It is a simulation: nothing real happens between statuses.
- **Stateless MCP.** Each request builds its own server for the token's user. Simple and safe on
  serverless, but the server cannot push updates to a client.
- **Outside MCP clients.** The server guarantees an order matches a fresh preview. It cannot prove
  a human said yes; that depends on the client. Genie enforces it in its own code.
- **Yes detection is a word list.** Predictable and testable, but unusual phrasings are rejected
  and the user is asked to reply "yes".
- **Search filters in memory.** Fine for 120 restaurants and 3,000 dishes; a larger catalogue
  would need the filters in SQL.
- **Small model first.** Gemini Flash-Lite answers quickly and was available when Flash returned
  overload errors; Flash is the fallback.
