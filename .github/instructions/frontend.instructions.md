---
applyTo: "frontend/**/*.ts, frontend/**/*.tsx, frontend/**/*.scss, frontend/**/*.css"
---

# Storefront (Next.js 16 App Router)

Full design: [docs/architecture/frontend.md](../../docs/architecture/frontend.md).

## Structure

```
src/app/                 # routes; [...slug] = CMS catch-all; api/ = route handlers
src/components/
  core/                  # shared logic + global widgets
  templates/             # registry.tsx + core/, modern-clean/, classic-elegance/
  atoms|molecules|organisms|ui
src/providers/           # Store, Cart, Auth, Wishlist, Compare, Currency, …
src/lib/api.ts           # CLIENT singleton (fetch wrapper + auth/session)
src/lib/api/             # SERVER helpers (server-store, layouts, menus, modules)
src/lib/revalidation.ts  # ISR/cache configuration
src/styles/templates/    # per-template styles
src/types/               # shared types
```

## Conventions

- **Server components by default.** Add `'use client'` only for state/effects/browser APIs.
- Server-side data: use helpers from `@/lib/api/*` with `getCacheOptions(...)`; always send `x-channel: NEXT_PUBLIC_CHANNEL_CODE || 'WEB'` and forwarded headers.
- Client-side data: use the singleton `import api from '@/lib/api'` (it injects `X-Store-ID`, `X-Session-ID`, Bearer token, `X-Channel`).
- Store resolution happens in the root `src/app/layout.tsx` via `getServerStore()` → `resolveStoreByDomain` (memory → file → API). Do not re-fetch the store in child components.
- Templates: resolve components with `getComponent(name, templateId)` from `@/components/templates/registry`; never import a template component directly in a page.
- Theming: per-store `themeConfig` is converted to CSS variables server-side in `layout.tsx`; styles are SCSS modules under `src/styles/templates/`.
- Types live in `src/types`; keep API response types aligned with backend models.
- Use the `@/*` alias. Prefer direct imports over large barrels.
- `next.config.ts` enables React Compiler, `optimizePackageImports`, AVIF/WebP, and a **Report-Only** CSP. Preserve it.

## Auth / tokens

- Access token stays **in memory**; refresh token is an **httpOnly cookie** managed by `src/app/api/auth/session/route.ts`.
- Never read/write auth tokens in `localStorage` (only the legacy migration path in `api.ts` touches them).

## Validation

- `npm run lint` in `frontend/`.
- Add `npm run build` for route/config/type changes (prebuild runs codegen: menu/store config + clean).
- Dev uses `cache: 'no-store'`; ISR only applies in production.
