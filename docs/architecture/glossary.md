# Glossary

| Term | Meaning |
| --- | --- |
| **Store** | Tenant root. Has domains, settings, theme, currency, price visibility. |
| **Channel** | Client surface: `WEB` (storefront), `POS`, `ADMIN`. Sent as `X-Channel`. |
| **Session** | Guest identity (`X-Session-ID`) used for carts/wishlist before login. |
| **Customer** | Global storefront account (`Customer` model); can shop across stores. |
| **User** | Admin/POS operator (`User` model) with a role and `storeIds[]`. |
| **Role** | `super_admin`, `admin`, `store_admin`, `pos_user` (backend routes also reference `customer`, `pos`). |
| **Store context** | `req.storeId` / `req.store` resolved from `X-Store-ID` by `storeContext`. |
| **Template** | Presentation variant (`core`, `modern-clean`, `classic-elegance`) selected per store. |
| **Theme config** | Per-store colors/fonts/scripts converted to CSS variables. |
| **Layout** | Admin-designed page composition (homepage, category, product, …) stored per store. |
| **Module** | Storefront homepage section (hero, banners, product grid, …) defined in layout data. |
| **Slug registry** | Per-store unique mapping `slug → entityType/entityId`, powering `[...slug]`. |
| **ISR** | Incremental Static Regeneration; storefront fetch/page caching with `revalidate`. |
| **Channel price visibility** | Per-store setting that hides prices on `WEB`; enforced in controllers. |
| **Held order** | Parked POS cart (`POSHeldOrder`). |
| **POS session** | Cashier shift (`POSSession`). |
| **Offline queue** | POS mutations queued while offline and replayed by the sync service. |
| **Log schema** | PostgreSQL `logs` tables (activity/API/audit/security/search), optional. |
| **Activity log** | Audit trail written by `activityLoggerMiddleware` → log pipeline. |
| **Correlation id** | Per-request id used to trace logs across services. |
| **Demo mode** | `DEMO=true` blocks destructive operations (`checkDemoMode`). |
| **Static server** | Dedicated Express host for uploads (port 3003). |
| **Contract test** | `backend/scripts/public-contract-ci-test.js`, run via `npm test`. |
