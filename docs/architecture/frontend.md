# Storefront (frontend)

Next.js 16 App Router, React 19, Tailwind 4 + SCSS modules, SWR for client data. Multi-tenant per domain, template/theme driven.

## Rendering & store resolution

```mermaid
sequenceDiagram
  participant B as Browser
  participant N as Next.js server (layout.tsx)
  participant SC as store-cache (Redis/Memcached → memory → file)
  participant API as Backend /api

  B->>N: GET / (Host: store.example.com)
  N->>SC: resolveStoreByDomain(host)
  alt cache hit
    SC-->>N: store
  else miss
    SC->>API: GET /stores/domain/:domain
    API-->>SC: store
  end
  N->>API: GET /stores/:id/currencies, /menus, layouts
  N-->>B: HTML with theme CSS vars + providers
```

- Root `src/app/layout.tsx` resolves the store once per request and wraps the app in providers.
- `src/lib/api/server-store.ts` → `getServerStore()`; `src/lib/store-cache.ts` is the cache chain (shared cache → memory → file → API). Localhost falls back to `FALLBACK_STORE_ID`.
- The `[...slug]` route is `dynamic = 'force-dynamic'` because tenant/domain resolution is per-request; featured data fetches still use ISR options.
- Other routes use `revalidationConfig` from `src/lib/revalidation.ts` (all overridable by `NEXT_PUBLIC_REVALIDATE_*` env vars). Dev forces `no-store`.

## Providers (order matters)

Actual nesting in `layout.tsx`:

`StoreProvider` (store, template, theme, menus; renders `CurrencyProvider` inside) → `UIProvider` → `AnalyticsProvider` → `CustomerProvider` (auth) → `InterestProvider` → `CartProvider` → `WishlistProvider` → `CompareProvider` → `ToastProvider` → `DialogProvider`.

Adding a provider that depends on store/cart state must be nested inside the relevant provider above it.

Client hooks: `useStore()`, `useTemplateId()`, `useThemeConfig()`, plus provider-specific hooks.

## Templates

- `src/components/templates/registry.tsx` maps `ComponentName` × `templateId` → component, using `next/dynamic` so only the active template ships.
- Templates: `core` (fallback), `modern-clean`, `classic-elegance`.
- Components follow **Container** (logic) + **Template** (presentation) per type: `Header`, `Footer`, `HomePage`, `ProductCard`, `CategoryPage`, `ProductPage`, `SearchPage`, `Blog*`, `StaticPage`, etc.
- Resolve with `getComponent(name, templateId)`. Add new component types to the registry for every supported template.

## Theming

- `themeConfig` (per store) → CSS variables generated server-side in `layout.tsx` (`--color-primary`, `--color-secondary`, …).
- Per-store Google Fonts stylesheet is generated in the layout.
- Template styles: `src/styles/templates/`; component styles: `*.module.scss`.
- Theme scripts (`customScripts`) are injected via `ThemeScriptInjector`; CSP is Report-Only because of this.

## Data access

| Context | Use |
| --- | --- |
| Server component | helpers in `src/lib/api/` (`server-store`, `layouts`, `server-menu`, `server-modules`) with `getCacheOptions()` |
| Client component | singleton `import api from '@/lib/api'` (fetch wrapper) |
| Route handler | `src/app/api/*` |

Client singleton injects `X-Store-ID`, `X-Session-ID`, `Authorization: Bearer`, `x-channel` (`NEXT_PUBLIC_CHANNEL_CODE || 'WEB'`), 30s timeout, and handles 401 → token refresh queue.

> `NEXT_PUBLIC_API_URL` must include the `/api` prefix (e.g. `http://localhost:3001/api`). The client singleton appends endpoints directly (`api.get('cart')` → `<base>/cart`), while server helpers default to `.../api`.

## Auth

- Access token is kept **in memory** (`ApiClient.token`); refresh token is stored in an **httpOnly cookie** by `src/app/api/auth/session/route.ts` (+ `/refresh`).
- `AuthProvider` (`CustomerProvider`) exposes customer state; protected pages live under `account/`, `orders/`, `wishlist/`, `checkout/`.
- Legacy `localStorage` tokens are migrated and removed once.

## Routes

Public: `/`, `/products`, `/[...slug]` (category/product/CMS page), `/search`, `/cart`, `/checkout`, `/blog`, `/track`, `/compare`, `/wishlist`, `/account`, `/orders`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/auth`, `/ai`, `/offline`.
Route handlers: auth session, blog proxy, public products, indexnow, revalidate.

## PWA

- `public/sw.js` service worker, `src/components/pwa/`, `/manifest.json`, `/offline`.
- Registration and update handling in `src/lib/pwa/` and components.

## Performance & config

`next.config.ts` enables: React Compiler, `optimizeCss`, `scrollRestoration`, `optimizePackageImports` (lucide, react-icons, framer-motion, swiper, swr, stripe), `staleTimes` (dynamic 30s / static 300s), compression, AVIF/WebP, long image cache.
Security headers: HSTS, nosniff, frame options, referrer policy, permissions policy, **CSP Report-Only**.

`serverExternalPackages: ['ioredis','memjs']` — keep Node-only cache libs out of the client bundle (`store-cache.ts` uses `webpackIgnore` dynamic imports).

## Observability

Sentry via `sentry.{client,server,edge}.config.ts`. Console statements are stripped in production except `error`/`warn`.

## Build

```bash
npm run dev     # predev cleans .next; port 3002
npm run build   # clean + codegen (menu/store config) + next build
npm run start   # port 6101
npm run lint
```

Codegen scripts live in `frontend/scripts/` and are required — do not skip the build when config changes.
