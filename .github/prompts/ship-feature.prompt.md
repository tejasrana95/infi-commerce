---
description: Plan, implement, and validate a feature across the Infi Commerce monorepo.
mode: agent
---

Ship this feature end-to-end:

`${input:feature:Describe the feature and which apps are affected (backend, frontend, admin, pos)}`

Workflow:

1. Read [AGENTS.md](../../AGENTS.md) and the instruction file(s) for the affected app(s).
2. Locate the closest existing implementation and mirror its patterns.
3. Plan the smallest set of surgical edits. Include:
   - Backend: route mount, middleware (auth/storeContext/validate), controller with `asyncHandler`, tenant-scoped queries, cache invalidation, Swagger annotation.
   - Storefront: server-first data fetching, template registry if UI component type is added, `x-channel`/store headers.
   - Admin: atomic components, `@/lib/api`, react-hook-form + zod.
   - POS: existing Zustand stores, `x-channel: POS`, offline tolerance.
4. Implement, preserving response shapes and auth requirements.
5. Validate only the touched apps:
   ```bash
   (cd backend && npm run lint && npm run build)
   (cd frontend && npm run lint && npm run build)
   (cd admin && npm run lint && npm run build)
   (cd pos && npm run lint && npm run build)
   ```
   Run only the apps you changed.
6. Summarize: changed files, tenant/channel considerations, validation results, and any follow-ups.

Do not reformat unrelated code, add a test framework, or bypass tenant scoping.
