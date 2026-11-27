# Admin panel

Next.js 16 App Router, React 19, MUI 7, SCSS modules, atomic design. Back office for all stores.

## Structure

```
src/app/<module>/page.tsx      # 50+ modules (products, orders, stores, settings, …)
src/app/layout.tsx             # MUI theme + auth/notification/confirm providers
src/components/
  atoms/ molecules/ organisms/  # atomic design
  dashboard/ products/ backup/  # feature-specific components
  ProtectedRoute.tsx
  DashboardLayout.tsx
src/contexts/                  # Auth, Notification, AdminNotification, Currency, Confirm
src/hooks/                     # useAsync, useDebounce, useLocalStorage
src/lib/api.ts                 # axios singleton
src/services/                  # heroBanner, heroSlider services
src/theme/                     # MUI theme + provider
src/utils/
```

## Modules

Auth: `login`, `profile`, `admins`.
Catalog: `products`, `product-options`, `attributes`, `categories`, `brands`, `brand-showcases`, `sales`, `currencies`, `taxes`, `shipping`, `reviews`.
Orders: `orders`, `returns`, `pos-sessions`, `accounting`, `customers`.
CMS/layout: `pages`, `menus`, `layouts`, `hero-banners`, `hero-sliders`, `hero-sliders-edit`, `banners`, `banner-sliders`, `content-cards`, `testimonials`, `blog`, `forms`, `newsletter`, `notification-templates`.
Ops: `dashboard`, `settings`, `files`, `activity-logs`, `backup`, `payment-gateways`, `google-merchant`, `geo`, `geo-groups`, `barcode`, `notifications`, `stores`.

## Provider tree (`src/app/layout.tsx`)

`MUIThemeProvider` → `BrandingManager` → `NotificationProvider` → `AuthProvider` → `AdminNotificationProvider` → `CurrencyProvider` → `ConfirmProvider` → page.

## API client

`src/lib/api.ts` — axios instance:

- `baseURL = NEXT_PUBLIC_API_URL` (default `http://localhost:3000/api` — set the env in deployment).
- Request interceptor adds `Authorization: Bearer <localStorage.accesstoken>`.
- Response interceptor on 401 clears `accesstoken` + `adminUser` and redirects to `/login`.

Always import `api` from `@/lib/api`; do not create new axios/fetch clients.

## Auth

- `AuthContext` provides `user`/`loading`; `ProtectedRoute` redirects to `/login` when unauthenticated.
- Token key: `accesstoken`. User summary key: `adminUser`.
- Do not move tokens to cookies or another key without updating the interceptor.

## UI patterns

- Compose with atoms → molecules → organisms; keep `page.tsx` thin.
- Tables: `@mui/x-data-grid`. Forms: `react-hook-form` + `zod`. Rich text: TipTap. Charts: Recharts.
- Drag/drop (menus/layouts): `@dnd-kit/*`.
- Styling: MUI `sx`/theme and `*.module.scss` for layout-specific CSS.
- Route transitions: `nextjs-toploader`.
- Real-time: `socket.io-client` (reuse the existing connection setup).

## Validation

```bash
npm run lint
npm run build    # standalone output
npm run start    # port 6102
```

`next.config.ts` uses React Compiler + `optimizePackageImports`; build copies `public` and `.next/static` into the standalone output.
