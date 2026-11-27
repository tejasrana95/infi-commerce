# Backend

Express 4 + TypeScript + Mongoose 8, plus PostgreSQL for logs. Entry point: `backend/src/server.ts`.

## Layering

```
server.ts
  └─ /api → routes/index.ts
       └─ <domain>.routes.ts        # path + middleware chain
            └─ <domain>.controller.ts # business logic (asyncHandler)
                 ├─ models/*.ts        # Mongoose schemas
                 └─ services/*.ts      # shared/domain services
```

- **No path alias.** Relative imports only.
- `repositories/` exists only for log analytics. Domain data does not use a repository layer.
- `events/` holds domain event definitions + handlers; `registerEventHandlers()` runs at boot.

## Middleware order (server.ts)

1. `helmet` (cross-origin resource policy `cross-origin`)
2. `compression`, `morgan`
3. `cors` (`origin: "*"`, credentials)
4. JSON/urlencoded (10 MB limit)
5. `/health`
6. `/api`: `requestCorrelation` → `globalApiLimiter` → `optionalApiKeyAuth` → `channelMiddleware` → `activityLoggerMiddleware`
7. `/api`: `apiRoutes`
8. Sentry error handler (when configured), 404 handler, error handler
9. Socket.IO attached to the HTTP server; graceful shutdown flushes log queue and closes the log pool

## Route catalog (mounts in `routes/index.ts`)

| Group | Mounts |
| --- | --- |
| Auth | `/auth/customer`, `/auth/admin` |
| Catalog | `/stores`, `/categories`, `/products`, `/product-options`, `/attributes`, `/brands`, `/sales`, `/currencies`, `/tax-rates` |
| Commerce | `/cart`, `/checkout`, `/shipping`, `/coupons`, `/orders`, `/returns`, `/payment-gateways`, `/webhooks` |
| POS | `/pos`, `/pos-payment`, `/barcode` |
| Customers | `/customers`, `/wishlist`, `/compare`, `/reviews`, `/interests` |
| CMS / Layout | `/themes`, `/menus`, `/layouts`, `/pages`, `/blog`, `/content-cards`, `/global`, `/slug`, `/redirections` |
| Content | `/banners`, `/banner-sliders`, `/testimonials`, `/brand-showcases`, `/newsletter`, `/hero-banners`, `/hero-sliders` |
| Ops | `/dashboard`, `/files`, `/downloads`, `/forms`, `/backup`, `/settings`, `/api-keys`, `/activity-logs`, `/cleanup`, `/accounting`, `/google-merchant`, `/feeds` |
| Geo | `/geo`, `/geo-groups` |
| Notifications | `/notifications` |
| AI | `/ai`, `/ai/admin` |

## Auth & authorization

`middleware/auth.ts`:

| Export | Behavior |
| --- | --- |
| `authenticate` | Requires `Authorization: Bearer <jwt>`; sets `req.user = { id, email, role, storeIds }` |
| `authorize(...roles)` | 403 unless `req.user.role` is in the list |
| `optionalAuth` | Decodes if present; continues as guest otherwise |
| `isSuperAdmin` | `[authenticate, authorize('super_admin')]` |

Roles seen in routes: `super_admin`, `admin`, `store_admin`, `customer`, `pos` (confirm per route).

JWT config: `config.jwt.secret`, `expiresIn` (7d), refresh secret/expiry (30d). Refresh rotation is handled by the auth controllers.

## Tenant context

`middleware/storeContext.ts` reads `X-Store-ID`:

- Validates 24-char ObjectId.
- Loads the store with Redis cache (`CacheKeys.store`), checks `isActive`.
- Sets `req.storeId` and `req.store`.
- Variants: `storeContext` (optional), `storeContext.required`, `storeContext.optional`.

Controllers must additionally filter by `storeId` from `req.storeId`, body, or query.

## Channel

`middleware/channel.middleware.ts` uppercases `X-Channel` into `req.channel` (`WEB`, `POS`, `ADMIN`). Used for channel-specific behavior, e.g. hiding prices on `WEB` when the store disables price visibility (`product.controller.ts`).

## Validation & errors

- `validate(chains)` runs `express-validator` and returns `400` with `{ error, details: [{ field, message }] }`.
- `asyncHandler(fn)` forwards rejections to the error handler.
- `AppError(message, statusCode)` for expected failures.
- Error handler response: `{ error, message, stack? }` (`stack` only in development).

## Caching

- `cache.service.ts` — backend selection + memory fallback; `/health` reports status.
- `redis.service.ts` — Redis client with cache helpers.
- `utils/cache-keys.ts` — `CacheKeys`, `CACHE_TTL`.
- `utils/cache-invalidation.ts` — invalidate on writes.
- Category API caching is configurable (`CATEGORY_API_CACHE_ENABLED`, TTL days).

## Logging & observability

- Request correlation id per `/api` request.
- `activityLogger.middleware.ts` captures activity/API logs.
- `log-queue.service.ts` batches writes; `log-maintenance.service.ts` manages partitions/rollups.
- PostgreSQL `logs` schema via `config/logDatabase.ts` + `db/postgres/*`; optional and non-fatal at boot.
- Retention is **opt-in** (`LOG_RETENTION_ENABLED=false` by default).
- `scripts/postgres/*` — apply schema, ensure partitions, backfill from Mongo, smoke test.
- Sentry initialized when `SENTRY_DSN` is set.

## Domain services

`src/services/`: accounting, activity-intelligence, backup/restore, barcode, cache, google-merchant, inventory, log-*, notification(+queue), payment/ (gateway integrations), pdf, pos, redis, return-calculation, return-window, shipping-calculator, smart-shipping, slug, sms, socket, storage/, transactional-notification, turnstile, two-factor, whatsapp.

## Files & storage

- Uploads go to S3 when configured, otherwise local disk.
- The API does **not** serve uploads; `static-server` (or CloudFront/S3 public URL) serves them.
- `STATIC_URL` points clients at the file host.

## Payments

- Gateways: Razorpay, Stripe, PayPal (`config.paymentGateways`, `services/payment/`).
- Webhooks: `routes/webhook.routes.ts`; verify signatures in controllers before processing.
- POS QR payments: `/pos-payment`.
- Storefront uses Stripe Elements / Razorpay checkout; keys are public keys only client-side.

## Build & scripts

```bash
npm run dev        # ts-node-dev
npm run build      # tsc && cp -r src/templates dist/
npm run lint
npm run seed       # scripts/seed.ts
npm run seed:geo
npm run logs:apply-schema | logs:ensure-partitions | logs:backfill | logs:smoke-test
npm test           # build + public contract test
```

`tsconfig` enforces `strict`, `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`. Templates in `src/templates` are required at runtime (PDF/email), hence the copy step.

## Failure modes to respect

- Missing `MONGODB_URI` in production → boot fails by design.
- PostgreSQL unavailable → API boots, log persistence retries on demand.
- Cache unavailable → memory fallback (single-instance only).
- Demo mode (`DEMO=true`) blocks destructive operations via `checkDemoMode`.
