---
description: Trace an API request end-to-end across backend, storefront, admin, and POS.
mode: agent
---

Trace the following request/feature through the codebase and report the exact files and data flow:

`${input:request:Describe the request, e.g. "add product to cart" or "GET /api/products"}`

Do this:

1. Read [AGENTS.md](../../AGENTS.md) for conventions.
2. Find the entry point (UI action or HTTP route). Check `backend/src/routes/index.ts` for the mount path.
3. Follow route → middleware (auth, storeContext, validate, channel) → controller → model/service → DB.
4. Identify client calls in `frontend/`, `admin/`, and `pos/` that hit it, including headers (`X-Store-ID`, `X-Session-ID`, `X-Channel`, `Authorization`).
5. Note caching (`CacheKeys`, `redisService`, `getCacheOptions`) and invalidation points.
6. Report:
   - Mermaid sequence diagram (client → API → DB).
   - Ordered file list with one-line responsibility each.
   - Tenant/channel assumptions and any gaps or risks.

Do not modify code unless asked.
