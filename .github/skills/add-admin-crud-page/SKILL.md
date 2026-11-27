---
name: add-admin-crud-page
description: Add a new admin CRUD module (list/create/edit/delete) in the Infi Commerce admin Next.js app using MUI, atomic components, react-hook-form + zod, and the shared axios client. Use when asked to "add an admin page", "add a CRUD screen", or add a management module.
---

# Add an admin CRUD module

## 1. Create the route

`admin/src/app/<feature>/page.tsx` (list) and, if needed, `admin/src/app/<feature>/[id]/page.tsx` or a dialog-based editor to match neighboring modules.

Model the page on the closest existing module (e.g. `admin/src/app/brands/`, `admin/src/app/categories/`).

## 2. Build with atomic design

- Small presentational pieces → `src/components/atoms`.
- Composed field groups → `src/components/molecules`.
- Tables, dialogs, complex sections → `src/components/organisms` or a module folder.
- Keep `page.tsx` thin: state + data hooks + composition.

## 3. Data access

```ts
import api from '@/lib/api';

const { data } = await api.get('/<resource>');
await api.post('/<resource>', payload);
await api.put(`/<resource>/${id}`, payload);
await api.delete(`/<resource>/${id}`);
```

- `api` attaches the bearer token from `localStorage['accesstoken']` and handles 401 redirect.
- Reuse an existing `src/services/<domain>.service.ts` when one exists; otherwise keep calls in a service file, not inline in multiple components.
- For multi-store admin actions, send `X-Store-ID` where the backend expects store context (check the controller).

## 4. Forms

- `react-hook-form` + `zod` via `@hookform/resolvers`.
- Define the schema next to the form/component; surface validation messages with MUI `helperText`.
- Confirm destructive deletes with a dialog before calling the API.

## 5. UI consistency

- Use `@mui/material` and `@mui/icons-material`; use `@mui/x-data-grid` for large tables.
- Use the shared `src/theme`; use SCSS modules for layout-only styles.
- Use `nextjs-toploader`/existing navigation patterns for route transitions.

## 6. Validate

```bash
cd admin
npm run lint
npm run build     # type + route validation
```

## Pitfalls

- Don't introduce a new HTTP client; use `@/lib/api`.
- Don't bypass `ProtectedRoute` conventions used by the module.
- Don't store tokens anywhere except the existing `accesstoken` key.
- Keep list pagination/filter query params aligned with the backend controller.
