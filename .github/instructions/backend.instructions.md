---
applyTo: "backend/**/*.ts"
---

# Backend (Express + TypeScript + MongoDB)

Full design: [docs/architecture/backend.md](../../docs/architecture/backend.md) and [data-model.md](../../docs/architecture/data-model.md).

## Structure

```
src/server.ts        # bootstrap, middleware order, Socket.IO, shutdown
src/routes/          # *.routes.ts, all mounted under /api in routes/index.ts
src/controllers/     # business logic, one file per domain
src/models/          # Mongoose schemas (tenant collections carry storeId)
src/services/        # shared/domain services (cache, payment, log, socket, …)
src/middleware/      # auth, validation, storeContext, channel, rate limit
src/config/          # config + DB connections + swagger
src/db/postgres/     # log DB client/partitions (NOT primary data)
src/events/          # domain event handlers
scripts/             # seed + log maintenance scripts
```

## Conventions

- **Import with relative paths** (no `@/` alias in backend).
- Add a route in `routes/<domain>.routes.ts`, then mount it in `routes/index.ts`. Do not create ad-hoc app mounts in `server.ts`.
- Use `authenticate` / `authorize(...roles)` / `optionalAuth` from `middleware/auth.ts`; use `validate([...])` with `express-validator` chains from `middleware/validation.ts`.
- Wrap async controllers with `asyncHandler`; throw `AppError(message, statusCode)` for expected failures.
- **Tenant scoping**: read store from `req.storeId`/`req.store` (via `storeContext`) or `storeId` in body/query, and include it in every query/filter. Reject cross-store access.
- Channel behavior: `req.channel` is set from `X-Channel`; WEB price visibility is enforced by helpers (see `product.controller.ts`).
- Responses: existing endpoints use `{ error, message }` for errors and often `{ <resource> }` / paginated `{ data, pagination }`. Preserve the surrounding shape.
- Caching: use `redisService` + `CacheKeys`/`CACHE_TTL` (`utils/cache-keys.ts`) and invalidate on writes (`utils/cache-invalidation.ts`). Never cache tenant data under a global key.
- Validation and the error handler live in `server.ts`; also handle 404 there.
- Swagger is JSDoc-based via `config/swagger.ts`; annotate new public endpoints.
- Logs: activity/API logging is automatic (`activityLoggerMiddleware`); PostgreSQL log DB is optional and best-effort.

## Build constraints

- `tsconfig` has `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`. Unused imports/vars fail `npm run build`.
- `npm run build` = `tsc && cp -r src/templates dist/`. Templates are required at runtime.
- `npm test` builds then runs the public contract test; it is slow — use only when contracts changed.

## Do not

- Do not use Prisma/PostgreSQL for domain data; MongoDB is primary.
- Do not serve uploads from the API; use `static-server` / S3.
- Do not bypass `storeContext` for tenant routes.
