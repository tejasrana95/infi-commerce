---
name: add-storefront-feature
description: Add a feature or page to the Infi Commerce multi-tenant Next.js storefront while preserving SSR store resolution, per-store theming, template registry, ISR caching, and token security. Use when asked to "add a storefront page/component", "change the customer site", or "add a theme/template feature".
---

# Add a storefront feature

## 1. Decide the rendering mode

- **Server component (default)** — data fetching, SEO, store/theme resolution.
- **Client component (`'use client'`)** — only for state, effects, browser APIs, or event handlers.
- Keep client boundaries small and deep; never mark a whole page client just to use one hook.

## 2. Route

Create under `frontend/src/app/<route>/page.tsx`. CMS-driven pages are served by the `[...slug]` catch-all — extend that flow for dynamic pages instead of adding a top-level route per page.

Metadata: add `generateMetadata` when the page is public (SEO). Follow existing `sitemap.ts` / `robots.ts` conventions for indexability.

## 3. Data fetching

Server:

```ts
import { getCacheOptions } from '@/lib/revalidation';
const res = await fetch(`${API}/products?storeId=${storeId}`, {
  ...getCacheOptions('productList'),
  headers: { 'x-channel': process.env.NEXT_PUBLIC_CHANNEL_CODE || 'WEB', 'X-Store-ID': storeId },
});
```

Client:

```ts
import api from '@/lib/api';
const data = await api.get('/cart');
```

Rules:
- Always send the store context and `x-channel`.
- Do **not** re-resolve the store; `layout.tsx` provides it via `StoreProvider`. Use `useStore()` on the client or `getServerStore()` on the server.
- Pick the correct cache policy from `revalidationConfig` (`lib/revalidation.ts`); don't hardcode `no-store` in production paths.

## 4. Templates & theming

- Resolve UI via `getComponent(name, templateId)` from `@/components/templates/registry`; never import a concrete template in a page.
- Add a new component type to `registry.tsx` for both `core` and each template that supports it.
- Style with SCSS modules; consume theme CSS variables emitted by `layout.tsx` (`--color-primary`, etc.) instead of hardcoding store colors.
- Template-specific styles live in `src/styles/templates/`.

## 5. Providers / state

- Reuse existing providers (`Cart`, `Wishlist`, `Compare`, `Auth`, `Currency`, `Interest`). Don't add a parallel cart or auth context.
- Client cart/session calls use the `api` singleton which injects `X-Session-ID`, `X-Store-ID`, and bearer token.

## 6. PWA / widgets

- Global widgets are lazily mounted (`ClientOnlyWidgets`, `DeferredGlobalWidgets`, `ThemeScriptInjector`). Add new third-party scripts there, not directly in `layout.tsx`.
- Do not change the Report-Only CSP to enforcing.

## 7. Validate

```bash
cd frontend
npm run lint
npm run build     # required for route/type/config changes; runs codegen + clean
```

## Pitfalls

- Using `@/lib/api` for a server fetch — `@/lib/api` is the client singleton; use `@/lib/api/server-store` etc. for server helpers.
- Fetching without `storeId`/`x-channel` → wrong tenant or channel behavior.
- Importing a template component directly → breaks template switching.
- Persisting auth tokens in `localStorage` → security regression.
- Adding `'use client'` high in the tree → larger bundles and lost SSR.
