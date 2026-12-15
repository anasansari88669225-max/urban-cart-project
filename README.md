# Urban Cart — AI-Powered E-Commerce Platform

A complete, production-oriented storefront: **Express 5 + TypeScript** backend, **React 19 + Vite** frontend, **Supabase PostgreSQL** with full Row Level Security, and a **Google Gemini** AI shopping assistant that is grounded in live catalog data — it can only recommend products that actually exist in the database, at current prices, with current stock.

```
Browser (React SPA)  ──►  Express API (TypeScript)  ──►  Supabase PostgreSQL (RLS)
        │                        │         │
        └── Supabase Auth ◄──────┘         └── Google Gemini (function calling → real DB queries)
```

## What's inside

| Area | Highlights |
| --- | --- |
| Storefront | Home (hero, categories, featured/trending/best sellers/new arrivals, AI intro, promo, newsletter), Shop with filters + sort + pagination, product pages with gallery/specs/reviews/related, compare tray (up to 4 products), cart, COD checkout, order confirmation |
| Accounts | Supabase Auth email+password, profile management, order history & detail, wishlist, saved addresses |
| AI Assistant | "Aria" chat widget — Gemini tool calling against the live database (search / details / compare / availability / categories), honest keyword fallback when no API key is set, persisted conversations for users and guests |
| Admin | Protected dashboard: overview stats + 14-day revenue chart, order management with status flow, product CRUD with specs/images, category CRUD, inventory management, customers, review moderation, newsletter list, contact inbox |
| Security | RLS on every table (tested), server-side authorization, zod validation on every route, rate limiting, Helmet + CSP + CORS allowlist, transactional order placement with `SELECT … FOR UPDATE` stock locking, DB-level trigger that blocks self-promotion to admin |
| Tests | 69 integration tests running against a **real embedded PostgreSQL** with the exact Supabase migrations, plus RLS policy tests via `SET ROLE` |

## Quick start

Prerequisites: **Node.js 22+** and a (free) [Supabase](https://supabase.com) project.

```powershell
# 1 — install
npm install

# 2 — configure (then edit .env with your Supabase values, see below)
Copy-Item .env.example .env

# 3 — create the database schema and seed the demo catalog (31 products)
npm run db:migrate
npm run db:seed

# 4 — run (API on :4000, storefront on :5173)
npm run dev
```

Open **http://localhost:5173**, register an account, then promote yourself:

```powershell
npm run make-admin -- your@email.com
```

Sign out and back in — the admin dashboard appears at **/admin**.

### Production build & run

```powershell
npm run build          # server → dist/, client → client/dist/
npm start              # one Express process serves the SPA + API on :4000
```

### Tests

```powershell
npm test               # 69 integration tests on a real embedded PostgreSQL
```

The suite boots its own throwaway Postgres, applies the production migrations, seeds the catalog, stubs only Supabase Auth (an HTTP stub), and exercises the whole stack — including RLS policies and the admin-escalation guard.

## Supabase setup (step by step)

1. Create a project at [supabase.com/dashboard](https://supabase.com/dashboard).
2. **Settings → API** — copy the *Project URL* and the *publishable (anon) key* into `.env` (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, and the `VITE_` copies).
3. **Connect → Connection string → URI** — choose the **Session pooler** URI, replace `[YOUR-PASSWORD]`, and set it as `DATABASE_URL`. (The pooler works over IPv4; the direct `db.xxx.supabase.co` host requires IPv6.)
4. Run `npm run db:migrate` — this creates all 18 tables, indexes, triggers and RLS policies (the `0001` migration is a no-op on Supabase).
5. Run `npm run db:seed` — 31 curated products, 7 categories, 3 images each, ~80 reviews.
6. Recommended for a smooth demo: **Authentication → Providers → Email** → disable *"Confirm email"*, so sign-up is instant. If you leave it on, users must click the confirmation link before signing in (the UI handles both cases).

That's it — no service-role key is needed anywhere; the backend uses your database connection string only.

## Gemini setup (the AI assistant)

1. Get a key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey).
2. Put it in `.env` as `GEMINI_API_KEY` (server-side only — it is never prefixed with `VITE_` and never shipped to the browser).
3. Restart the server. `GET /api/health` now reports `ai.enabled: true` and the chat widget goes live.

- Model is configurable via `GEMINI_MODEL` (default `gemini-4-hydrogen`, the current general-purpose model in Google's docs; alternatives: `gemini-4-carbon` for strongest reasoning, `gemini-3.8-flash` for the previous generation).
- The assistant uses the official `@google/genai` SDK **Interactions API** with function calling: `search_catalog`, `get_product_details`, `compare_products`, `check_availability`, `list_categories`. Every product, price and stock figure it quotes comes from these real database queries.
- Requests have a hard HTTP timeout (`AI_TIMEOUT_MS`), quota/auth/server errors degrade gracefully to an honest keyword-search reply, and secrets are never logged.

## Environment variables (`.env`)

| Variable | Where | Purpose |
| --- | --- | --- |
| `PORT` | server | API port (default 4000) |
| `NODE_ENV` | server | `development` / `production` |
| `CLIENT_URL` | server | Allowed browser origins (comma-separated, CORS) |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` | server | Verifies auth tokens via Supabase Auth |
| `DATABASE_URL` | server | Supabase Postgres (Session pooler URI recommended) — privileged, server-side only |
| `GEMINI_API_KEY` | server | Gemini API key — **leave empty until you add yours** |
| `GEMINI_MODEL` | server | Default `gemini-4-hydrogen` |
| `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` | client | Public by design; auth only. RLS protects the data |
| `AI_TIMEOUT_MS`, `AI_MAX_TOOL_ROUNDS`, `AI_HISTORY_MESSAGES`, `AUTH_CACHE_TTL_MS`, `DB_POOL_MAX` | server | Tunables with sane defaults |

## API surface (all under `/api`, JSON `{ success, data | error }`)

Public: `GET /health` · `GET /products` (q, category, brands, minPrice, maxPrice, minRating, inStock, sort, page, limit) · `GET /products/facets` · `GET /products/home` · `POST /products/batch` · `GET /products/:slug` · `GET /categories` · `POST /newsletter/subscribe` · `POST /contact` · `POST /ai/chat` · `GET /ai/status` · `GET/DELETE /ai/conversations[/:id]`

Customer (Bearer token): `GET /auth/me` · `PATCH /auth/me` · cart `GET/POST/DELETE` + `POST /cart/merge` · wishlist `GET`, `POST /toggle/:id` · addresses CRUD + default · `POST /orders` · `GET /orders[/:id|/number/:no]` · `POST /reviews/product/:id`

Admin (`/admin/*`): overview · products CRUD · categories CRUD · `PATCH /inventory/:productId` · orders list/detail/`PATCH :id/status` · customers · reviews moderate/delete · newsletter · contact messages.

## Database (18 tables, all with RLS)

`profiles, categories, products, product_images, inventory, carts, cart_items, wishlists, wishlist_items, addresses, orders, order_items, reviews, newsletter_subscribers, contact_messages, ai_conversations, ai_messages` + `schema_migrations`.

Key guarantees: prices/stock read from DB inside a transaction with `FOR UPDATE` (no oversell, no client-trusted prices); order items are price/name snapshots; `products.rating`/`review_count` maintained by trigger; customers can never flip `is_admin` (trigger guard, covered by tests); anonymous API keys can only read the public catalog — nothing private.

## Project structure

```
├── client/                 React 19 + Vite SPA (pages, components, contexts, styles)
│   └── public/images/      102 optimized product/category/hero photos
├── server/src/
│   ├── routes/             one router per domain (thin controllers)
│   ├── services/           business logic (productService, orderService, ai/* …)
│   ├── middleware/         auth, validation, rate limits, error handler
│   └── db/                 pg pool, migration runner, seed, curated catalog
├── server/tests/           69 integration tests + embedded-Postgres harness
├── supabase/migrations/    0001 auth compat shim · 0002 schema · 0003 RLS
└── scripts/                make-admin, image pipeline, migration validation
```

## Deployment notes

- Deploy anywhere Node 22 runs (Render, Railway, Fly.io, a VPS…): `npm ci && npm run build && npm start`, set the env vars above, done — one process serves both API and built SPA.
- Keep `.env` out of git (already ignored). The only genuinely secret values are `DATABASE_URL` and `GEMINI_API_KEY`.
- After deploying, point your custom domain at the app and update `CLIENT_URL` accordingly.

## Notes & caveats

- **Product photography** comes from web image search (partly CC-licensed Openverse results). For a real store, replace `client/public/images/` with licensed photography — paths stay the same.
- **Payments**: Cash on Delivery only, by design — no fake payment gateway. Card payments would integrate Stripe/Paystack in `orderService.placeOrder`.
- The AI assistant falls back to keyword search (clearly labelled) until `GEMINI_API_KEY` is set — no fake "AI" responses.
- Fictional brands (Sonique, Nexora, Kiro, Lumenor, Volt, Halcyon, Meridian, Ember, Loam, Halide, Anchor, Cityfold, Novaphone) keep demo data coherent and legally clean.

## Live preview deployment (self-contained demo)

The project can be deployed as a fully self-contained live preview — real server, real embedded PostgreSQL, real accounts — without any Supabase project or API keys:

```powershell
node scripts/build-stage.mjs     # builds .zcode-site/stage (client + server + DB, ICU gzipped under the 25 MB limit)
node skills/site-deploy/scripts/zcode-site.mjs deploy .zcode-site/stage --new --name "Urban Cart — AI Shopping Demo" --prefix urban-cart
```

- `DEMO_AUTH=true` mounts GoTrue-compatible auth endpoints (`/auth/v1`) backed by the demo database, so the untouched client can register and sign in. **Never enable this with real Supabase.**
- `VITE_SUPABASE_URL=self` makes the client use the page's own origin for auth.
- Demo accounts created at boot: `admin@urbancart.demo / Admin#12345` (admin dashboard) and `demo@urbancart.demo / Demo#12345` (customer). Data resets when the container restarts.
- The AI assistant runs in its honest keyword mode (no Gemini key is ever uploaded).
