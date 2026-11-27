# System overview

Multi-tenant, multi-store e-commerce and POS platform. One Express API serves three Next.js clients and owns all domain data.

## Runtime topology

```mermaid
flowchart TB
  subgraph Public
    DNS[Store domains] --> FE
  end

  subgraph Apps
    FE[Storefront<br/>Next.js 16 · :6101]
    AD[Admin<br/>Next.js 16 · :6102]
    PO[POS<br/>Next.js 16 · :6106]
    SS[Static server<br/>Express · :3003]
  end

  subgraph API
    BE[Backend<br/>Express · :3001<br/>/api · /health · Socket.IO]
  end

  subgraph Data
    MG[(MongoDB<br/>primary)]
    PG[(PostgreSQL<br/>logs schema)]
    CA[(Redis / Memcached)]
    S3[(S3-compatible<br/>uploads)]
  end

  FE -->|REST + WS| BE
  AD -->|REST + WS| BE
  PO -->|REST + WS| BE
  FE -->|images/files| SS
  AD -->|images/files| SS
  BE --> MG
  BE --> PG
  BE --> CA
  BE --> S3
  BE -. serve URLs .-> SS
```

## Ports

| App | Dev | Prod `start` | Notes |
| --- | --- | --- | --- |
| backend | 3001 | 3001 | `PORT`; `/api`, `/health`, `/api-docs` (non-prod) |
| frontend | 3002 | 6101 | `PORT` |
| admin | 3000 | 6102 | standalone server |
| pos | 3004 | 6106 | standalone server |
| static-server | 3003 | 3003 | uploads, rate-limited |

Dev ports come from each `package.json`. Prod ports come from the `start` scripts and `deploy.sh`.

## Data stores

| Store | Purpose | Optional |
| --- | --- | --- |
| MongoDB | All domain data (stores, catalog, orders, CMS, customers, POS) | No |
| PostgreSQL | `logs` schema: activity, API, audit, security, search logs | Yes (`LOG_DATABASE_URL`) |
| Redis | Cache + slug/store caching | Yes (`REDIS_ENABLED`) |
| Memcached | Alternate cache backend | Yes (`MEMCACHED_ENABLED`) |
| S3-compatible | Uploaded files / invoices / archives | Configured via `AWS_*` / `S3_*` |
| Local FS | `uploads/`, `storage/` (dev/fallback) | — |

Cache backend selection and fallback live in `backend/src/services/cache.service.ts`.

## Request path (backend)

```mermaid
sequenceDiagram
  participant C as Client
  participant H as helmet/compression/cors/morgan
  participant R as requestCorrelation + rateLimit
  participant K as apiKeyAuth (optional)
  participant M as channel + activity logger
  participant RT as route
  participant MW as auth / storeContext / validate
  participant CT as controller
  participant DB as MongoDB

  C->>H: HTTP /api/*
  H->>R: parsed request
  R->>K: correlation id
  K->>M: channel from X-Channel
  M->>RT: activity context
  RT->>MW: authorize + scope
  MW->>CT: validated request
  CT->>DB: tenant-scoped query
  DB-->>CT: document(s)
  CT-->>C: JSON
```

## Environments

- **Development** — Mongo local, `DEMO=true` possible, Swagger enabled, ISR forced to `no-store` on the storefront, images unoptimized.
- **Production** — `MONGODB_URI` required, Swagger disabled, Sentry enabled when `SENTRY_DSN` is set, ISR/caching active.

## Cross-cutting

| Concern | Where |
| --- | --- |
| Multi-tenancy | `Store` model, `storeContext`, `X-Store-ID`, domain resolution |
| Auth | JWT (access + refresh), roles, httpOnly refresh cookie on storefront |
| Real-time | Socket.IO (`backend/src/services/socket.service.ts`) |
| Observability | Sentry (all apps), correlation ids, Mongo→Postgres log pipeline |
| Files | S3 or local, served by `static-server` |
| Payments | Razorpay, Stripe, PayPal + webhooks |
| AI | `backend/src/routes/ai.routes.ts`, `admin-ai.routes.ts`; storefront `AIAssistant` |
