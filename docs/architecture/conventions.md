# Conventions

Rules that are easy to violate and expensive to debug.

## Request headers

| Header | Set by | Read by | Purpose |
| --- | --- | --- | --- |
| `Authorization: Bearer <jwt>` | storefront/admin/POS clients | `authenticate`/`optionalAuth` | Identity |
| `X-Store-ID` | storefront client, POS, admin where needed | `storeContext`, controllers | Tenant context |
| `X-Session-ID` | storefront client (guest) | cart/session controllers | Guest cart identity |
| `X-Channel` | all clients (`WEB` / `POS` / `ADMIN`) | `channelMiddleware` → `req.channel` | Channel-specific behavior |
| `x-correlation-id` (generated if absent) | `requestCorrelation` | logs | Traceability |

When adding a new client call, copy the header pattern from the nearest existing call. Missing `X-Store-ID`/`X-Channel` is the most common cause of "empty data" or wrong pricing.

## API responses & errors

- Success: JSON resource, often wrapped (`{ store }`, `{ data, pagination }`). Preserve the surrounding shape; clients depend on it.
- Validation error (`400`): `{ error: 'Validation Error', details: [{ field, message }] }`.
- Auth: `401 { error: 'No token provided' | 'Invalid or expired token' | 'Unauthorized' }`; `403 { error: 'Forbidden: Insufficient permissions' }`.
- Generic error: `{ error, message, stack? }` (`stack` dev only).
- Throw `AppError(message, statusCode)` for expected failures; wrap async handlers with `asyncHandler`.

## Naming

| Thing | Convention |
| --- | --- |
| Backend files | `<domain>.routes.ts`, `<domain>.controller.ts`, `<Model>.ts` (PascalCase model), `<domain>.service.ts` |
| Middleware | `<purpose>.middleware.ts` |
| Frontend components | `PascalCase.tsx`; styles `PascalCase.module.scss` |
| Hooks | `useXxx.ts` |
| Types | `src/types/<domain>.ts` |
| Env vars | `SCREAMING_SNAKE_CASE`; public browser vars must start with `NEXT_PUBLIC_` |
| Mongo collections | model name pluralized by Mongoose (default) |

## Code style

- Backend: 4-space indent, single quotes, semicolons, relative imports.
- Admin/services: 2-space indent (match the file).
- Frontend/pos: follow the file's existing style; SCSS modules + Tailwind.
- TypeScript `strict` everywhere. Backend also forbids unused locals/params.
- Do not reformat unrelated code or introduce a new formatter.

## Environment variables

| App | File | Key vars |
| --- | --- | --- |
| backend | `backend/.env` | `PORT`, `MONGODB_URI`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `LOG_DATABASE_URL`, `REDIS_*`, `MEMCACHED_*`, `AWS_*`/`S3_*`, `RAZORPAY_*`, `STRIPE_*`, `PAYPAL_*`, `SMTP_*`, `SENTRY_DSN`, `TURNSTILE_*`, `DEMO` |
| frontend | `frontend/.env` | `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_CHANNEL_CODE`, `API_ORIGIN`, `NEXT_PUBLIC_REVALIDATE_*`, `FALLBACK_STORE_ID`, `USE_CACHE_JSON`, `SENTRY_*` |
| admin | `admin/.env` | `NEXT_PUBLIC_API_URL`, `PORT` |
| pos | `pos/.env` | `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_CHANNEL_CODE=POS`, `NEXT_PUBLIC_STORE_ID` |

Never commit `.env`. Update `env.example`/`.env.example` when adding a required var.

## Caching

Backend: key via `CacheKeys` (`backend/src/utils/cache-keys.ts`), set with `redisService`, invalidate in `utils/cache-invalidation.ts` on writes. Cache keys must include `storeId` for tenant data.

Storefront: choose type from `revalidationConfig`; dev forces `no-store`. Store lookups go through `store-cache` (shared → memory → file).

POS: catalog caches in IndexedDB (`services/*Cache.service.ts`).

## Auth & security

- Storefront: access token in memory; refresh token httpOnly cookie (`/api/auth/session`). No tokens in `localStorage`.
- Admin: `localStorage['accesstoken']` (interceptor-owned). Don't duplicate.
- Never log secrets, tokens, passwords, or full payment payloads.
- Verify payment webhook signatures before mutating orders.
- Tenant isolation is a security boundary: always include `storeId`.
- CSP is Report-Only by design. HSTS/headers are in `next.config.ts`.

## Git

- Branches: feature branches off `main`; `deploy.sh` pulls `GIT_BRANCH` (default `main`).
- Commits: imperative summary, scoped (`feat:`, `fix:`, `perf:`, `refactor:`, `docs:`), one logical change per commit.
- Include the Co-authored-by trailer when an AI agent authors the commit.
- Don't commit build output (`dist/`, `.next/`), `.env`, uploads, or `*.tsbuildinfo`.

## Deployment

`./deploy.sh` → optional git pull → auto-detect changed apps (or use `--frontend --admin --pos --backend --all`) → `npm install` + `npm run build` per app. `--no-pull` skips the pull. There is no process manager in the repo; restart services separately.

## Validation

| App | Command |
| --- | --- |
| backend | `npm run lint`, `npm run build`; `npm test` only for contract changes |
| frontend | `npm run lint`, `npm run build` |
| admin | `npm run lint`, `npm run build` |
| pos | `npm run lint`, `npm run build` |

No unit-test framework exists in the Next apps. Don't add one unless explicitly requested.
