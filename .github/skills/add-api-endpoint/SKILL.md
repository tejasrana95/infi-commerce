---
name: add-api-endpoint
description: Add or change a backend REST endpoint in the Infi Commerce Express API, including route, validation, auth, tenant scoping, controller, model changes, caching, and Swagger annotations. Use when asked to "add an API", "create an endpoint", "expose a route", or modify backend request handling.
---

# Add a backend API endpoint

Follow the existing layering: **route → middleware → controller → model/service**. Do not put business logic in `server.ts`.

## 1. Locate the domain

- Check mounts in `backend/src/routes/index.ts` (`router.use('/products', ...)` → `/api/products`).
- Reuse the existing `*.<domain>.routes.ts` / `.controller.ts` / model. Create new files only for a genuinely new domain.

## 2. Route

In `backend/src/routes/<domain>.routes.ts`:

```ts
import { authenticate, authorize, optionalAuth } from '../middleware/auth';
import { validate } from '../middleware/validation';
import { storeContext } from '../middleware/storeContext';

router.post(
  '/',
  authenticate,
  authorize('admin', 'store_admin', 'super_admin'),
  storeContext.required,      // tenant endpoints: require store context
  validate(createThingValidation),
  createThing,
);
```

Rules:
- Public read → `optionalAuth` (guest support). Admin write → `authenticate` + `authorize(...)`.
- Tenant routes always include `storeContext` (or read `req.storeId`).
- Mount a new router in `routes/index.ts`; never mount directly in `server.ts`.

## 3. Validation

Define `express-validator` chains in the controller (pattern: `createProductValidation`):

```ts
export const createThingValidation = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('storeId').isMongoId(),
];
```

## 4. Controller

```ts
export const createThing = asyncHandler(async (req: AuthRequest, res: Response) => {
  const storeId = req.storeId ?? req.body.storeId;
  if (!storeId) throw new AppError('Store context required', 400);

  const thing = await Thing.create({ ...req.body, storeId });
  await invalidateThingCache(storeId);
  res.status(201).json({ thing });
});
```

Checklist:
- Scope every query by `storeId`.
- Use `asyncHandler` + `AppError`.
- Invalidate relevant cache keys (`utils/cache-invalidation.ts`).
- Preserve response shape conventions (`{ error }`, `{ <resource> }`, pagination if list).
- Add channel rules when behavior differs for `WEB`/`POS` (`req.channel`).

## 5. Model

- In `backend/src/models/<Thing>.ts`, tenant collections must have `storeId: { type: Schema.Types.ObjectId, ref: 'Store', required: true, index: true }`.
- Add indexes for fields used in tenant-scoped filters.
- Reuse `slug.service` for slugs and `SlugRegistry`.

## 6. Docs

- Add JSDoc Swagger annotations for new public endpoints (Swagger is generated from source, not `swagger-spec.json`).

## 7. Validate

```bash
cd backend
npm run lint
npm run build          # enforces noUnusedLocals / strict types
```

Only run `npm test` if you changed public response contracts (it builds + runs the contract test).

## Pitfalls

- Missing tenant scope → cross-store data leak.
- Using Postgres/Prisma for domain data → wrong; Postgres is logs only.
- Unused imports fail `tsc`.
- Forgetting to mount the router in `routes/index.ts` → 404.
