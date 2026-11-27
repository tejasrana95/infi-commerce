# AGENTS.md — Infi Commerce

Single source of truth for AI agents. Read this first, then open the scoped guide for the app you touch:

| Working in | Read |
| --- | --- |
| `backend/` | [.github/instructions/backend.instructions.md](.github/instructions/backend.instructions.md) |
| `frontend/` | [.github/instructions/frontend.instructions.md](.github/instructions/frontend.instructions.md) |
| `admin/` | [.github/instructions/admin.instructions.md](.github/instructions/admin.instructions.md) |
| `pos/` | [.github/instructions/pos.instructions.md](.github/instructions/pos.instructions.md) |

Detailed design: [docs/architecture/README.md](docs/architecture/README.md).

## Efficient context use (token budget)

- Load **this file + the one scoped instruction** for the app you touch. Open architecture docs only for the subsystem involved.
- Use `grep`/`glob` to find the exact symbol, then read the narrow range. Avoid reading whole directories or generated files (`*.tsbuildinfo`, `dist/`, `.next/`, dumps in `backups/`).
- These docs are summaries. Before changing behavior, verify the detail in the cited source file.
- Reuse the skills/prompts instead of re-deriving a workflow: [skills](.github/skills/), [prompts](.github/prompts/).
- When reporting, cite file paths and short snippets, not full files.

---

## 1. Product

Multi-tenant, multi-store **e-commerce + POS** platform.

- **Admin** (`admin/`) — manage stores, catalog, content, orders, accounting, layout designer.
- **Storefront** (`frontend/`) — per-domain customer site, ISR/SSR, template + theme system.
- **POS** (`pos/`) — in-store terminal, offline-capable PWA.
- **Backend** (`backend/`) — one Express REST API + Socket.IO, MongoDB primary, PostgreSQL for logs.
- **Static server** (`static-server/`) — serves uploads on port 3003.

## 2. Monorepo map

| App | Stack | Dev port | Prod `start` port |
| --- | --- | --- | --- |
| `backend/` | Express 4, TypeScript, Mongoose 8, `pg`, Socket.IO, Swagger | 3001 | 3001 (`PORT`) |
| `frontend/` | Next.js 16 App Router, React 19, Tailwind 4, SCSS modules, SWR | 3002 | 6101 |
| `admin/` | Next.js 16, React 19, MUI 7, SCSS modules | 3000 | 6102 |
| `pos/` | Next.js 16, React 19, MUI 7, Zustand, Tailwind 4 | 3004 | 6106 |
| `static-server/` | Express static file server | 3003 | 3003 |

## 3. Commands

Run from the app directory. Never install/build the whole monorepo unless asked.

```bash
# backend
npm run dev            # ts-node-dev
npm run build          # tsc + copy templates
npm run lint
npm test               # builds, then runs public contract test (slow)

# frontend
npm run dev            # includes predev clean
npm run build          # prebuild runs codegen; then next build
npm run lint

# admin
npm run dev
npm run build && npm run start
npm run lint

# pos
npm run dev
npm run build && npm run start
npm run lint
```

Validation rule: run the **smallest** command that covers the change (usually `npm run lint` in the touched app; add `npm run build` for type-sensitive changes). There is no unit-test framework in the Next apps — do not invent one.

## 4. Architecture at a glance

```mermaid
flowchart LR
  subgraph Clients
    A[Admin :6102]
    F[Storefront :6101]
    P[POS :6106]
  end
  S[Static server :3003]
  B[Backend API :3001<br/>/api + /health + Socket.IO]
  M[(MongoDB<br/>primary data)]
  L[(PostgreSQL<br/>logs schema)]
  R[(Redis / Memcached<br/>optional cache)]
  O[(S3-compatible<br/>uploads)]

  A -->|REST /api| B
  F -->|REST /api| B
  P -->|REST /api| B
  F --> S
  A --> S
  B --> M
  B --> L
  B --> R
  B --> O
```

Request path: client → `/api/*` → `requestCorrelation` → rate limit → API-key (optional) → channel → activity logger → route → auth/`storeContext`/`validate` → controller → model/service → MongoDB.

## 5. Non-negotiable conventions

1. **Always scope tenant data by `storeId`.** Every catalog/content/order record belongs to a store. Never run an unscoped `find()` on tenant collections.
2. **Tenant + channel headers** (see [docs/architecture/conventions.md](docs/architecture/conventions.md#request-headers)):
   - `X-Store-ID` — store context
   - `X-Session-ID` — guest cart/session
   - `X-Channel` — `WEB` | `POS` | `ADMIN` (channel-specific behavior, e.g. hidden prices on WEB)
   - `Authorization: Bearer <jwt>`
3. **Auth**: JWT access token + refresh token. Storefront keeps access token **in memory** and refresh token in an **httpOnly cookie** (`/api/auth/session`). Admin uses `localStorage['accesstoken']`. Never put tokens in `localStorage` on the storefront.
4. **Roles**: `super_admin`, `admin`, `store_admin`, `customer`, `pos` (verify in `backend/src/middleware/auth.ts` and routes before relying on a role).
5. **Backend layering**: route → middleware → controller → model/service. Controllers hold business logic; shared logic goes in `services/`. `repositories/` is only used for log storage.
6. **Backend has no path alias** — use relative imports. Next apps use `@/*` → `src/*`.
7. **TypeScript is strict** in all apps. Backend also sets `noUnusedLocals`/`noUnusedParameters`, so unused imports break the build.
8. **Never commit secrets or `.env`**. Use the app's `env.example` / `.env.example`.
9. **Match existing style** — 4-space indent in backend, 2-space in admin/services, existing SCSS module + Tailwind patterns per app. Do not reformat unrelated files.

## 6. Where to look

| Task | Start at |
| --- | --- |
| Add/modify an API endpoint | `backend/src/routes/*.routes.ts`, `backend/src/controllers/*.controller.ts`, `backend/src/models/*.ts` |
| Multi-tenant / store resolution | `backend/src/middleware/storeContext.ts`, `frontend/src/lib/api/server-store.ts`, `frontend/src/lib/store-cache.ts` |
| Auth | `backend/src/middleware/auth.ts`, `backend/src/controllers/*-auth.controller.ts`, `frontend/src/providers/AuthProvider.tsx`, `frontend/src/app/api/auth/` |
| Caching | `backend/src/services/cache.service.ts`, `backend/src/services/redis.service.ts`, `backend/src/utils/cache-keys.ts`, `frontend/src/lib/revalidation.ts` |
| Storefront theme/templates | `frontend/src/components/templates/registry.tsx`, `frontend/src/styles/templates/`, `frontend/src/providers/StoreProvider.tsx` |
| Admin CRUD screen | `admin/src/app/<feature>/`, `admin/src/components/{atoms,molecules,organisms}/` |
| POS state/offline | `pos/src/store/`, `pos/src/lib/pwa/`, `pos/src/app/(pos)/` |
| Background jobs / logging | `backend/src/services/log-*.service.ts`, `backend/scripts/postgres/` |
| Deployment | `deploy.sh` |

## 7. Gotchas (read before editing)

- `frontend/src/lib/api.ts` is the **client singleton**; `frontend/src/lib/api/` is a **folder of server helpers**. `@/lib/api` resolves to the file — import server helpers explicitly (`@/lib/api/server-store`). `NEXT_PUBLIC_API_URL` must include `/api` (client calls append paths directly).
- **Prod start ports differ from dev ports** (see table). `deploy.sh` builds only the selected apps.
- **MongoDB is the primary database.** PostgreSQL (`LOG_DATABASE_URL`) stores only the `logs` schema. If `LOG_DATABASE_URL` is empty, log capture is disabled but the API still runs.
- Backend serves **no static uploads** — files are on `static-server` (`STATIC_URL`).
- Backend `build` copies `src/templates` → `dist/`; templates are needed at runtime for PDFs/emails.
- Storefront build has a codegen prebuild (`generate-menu-config.ts`, `generate-store-config.ts`) and a clean step; don't skip `npm run build` when validating config changes.
- `reactCompiler` and `optimizePackageImports` are enabled in frontend/admin/pos `next.config.ts`; large barrel imports are optimized, but prefer direct imports.
- CORS is currently `origin: "*"` with credentials — do not "fix" it silently; it is an intentional deployment decision.
- Storefront CSP is **Report-Only** on purpose (tenants inject `customScripts`). Don't promote it to enforcing without an explicit request.
- Dev mode fetch caching is forced to `no-store` in `frontend/src/lib/revalidation.ts`; production uses ISR times.
- `backend/swagger-spec.json` is generated/empty; live docs come from JSDoc in `src/config/swagger.ts` + route annotations.

## 8. AI documentation index

- [docs/architecture/system-overview.md](docs/architecture/system-overview.md)
- [docs/architecture/backend.md](docs/architecture/backend.md)
- [docs/architecture/frontend.md](docs/architecture/frontend.md)
- [docs/architecture/admin.md](docs/architecture/admin.md)
- [docs/architecture/pos.md](docs/architecture/pos.md)
- [docs/architecture/data-model.md](docs/architecture/data-model.md)
- [docs/architecture/conventions.md](docs/architecture/conventions.md)
- [docs/architecture/glossary.md](docs/architecture/glossary.md)
- Skills: [.github/skills/](.github/skills/)
- Prompts: [.github/prompts/](.github/prompts/)

## 9. Definition of done

1. Change is tenant-scoped and channel-correct.
2. Existing response shapes and auth requirements preserved.
3. `npm run lint` (and `npm run build` if types/config changed) passes in the touched app.
4. No unrelated files reformatted; no secrets added.
5. Docs updated only when behavior/conventions actually change.
