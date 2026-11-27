---
applyTo: "admin/**/*.ts, admin/**/*.tsx, admin/**/*.scss, admin/**/*.css"
---

# Admin panel (Next.js 16 + MUI 7)

Full design: [docs/architecture/admin.md](../../docs/architecture/admin.md).

## Structure

```
src/app/<feature>/page.tsx   # one folder per admin module (products, orders, settings, …)
src/components/atoms|molecules|organisms
src/components/dashboard, products, backup
src/lib/api.ts               # axios singleton
src/contexts/                # shared React contexts
src/hooks/                   # data hooks
src/services/                # module-specific API services
src/theme/                   # MUI theme
src/utils/
```

## Conventions

- **Atomic design**: compose pages from `atoms` → `molecules` → `organisms`; don't inline large UI blocks in `page.tsx`.
- API calls go through `import api from '@/lib/api'` (axios). It attaches `Authorization: Bearer <localStorage.accesstoken>` and redirects to `/login` on 401.
- Auth: token key is `accesstoken`; user summary is `adminUser`. Wrap protected pages with `ProtectedRoute` where the existing module does.
- Use MUI components and the shared `src/theme`; use SCSS modules for layout-specific styling.
- Forms: `react-hook-form` + `zod` (`@hookform/resolvers`). Keep validation schemas next to the form.
- Rich text uses TipTap; tables use `@mui/x-data-grid`; drag/drop uses `@dnd-kit`.
- Use `@/*` alias; server components only where the existing page already uses them.
- Live updates: `socket.io-client` is available; reuse the existing socket setup rather than creating a new connection.

## Validation

- `npm run lint` in `admin/`.
- `npm run build` for type/route changes. Production start uses the standalone server on port 6102.
