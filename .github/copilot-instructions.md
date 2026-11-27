# Copilot repository instructions

Infi Commerce is a multi-tenant e-commerce + POS monorepo: Express/Mongoose API (`backend/`), Next.js 16 storefront (`frontend/`), admin (`admin/`), POS (`pos/`), and a static upload server (`static-server/`).

**Read [AGENTS.md](../AGENTS.md) first.** It is the canonical repo guide and lists app-specific instruction files.

## Rules that apply everywhere

- Scope all tenant data by `storeId`; never query tenant collections unscoped.
- Send/preserve `X-Store-ID`, `X-Session-ID`, `X-Channel`, and `Authorization: Bearer` where the existing code does.
- Keep auth model intact: storefront access token in memory + refresh in httpOnly cookie; admin uses `localStorage['accesstoken']`. Never log or commit tokens/secrets.
- Backend: route → middleware → controller → model/service. No path alias; relative imports. TypeScript strict with `noUnusedLocals`.
- Next apps: server components by default, `'use client'` only when required; use `@/*` alias.
- Make surgical changes. Match existing formatting; do not reformat unrelated code.
- Validate with the smallest command in the touched app (`npm run lint`, add `npm run build` for type/config changes).

## Do not

- Do not add a new test framework to the Next apps; there is none.
- Do not move static uploads back into the backend, or change the Report-Only CSP.
- Do not assume PostgreSQL is the primary DB — it only stores logs.
- Do not invent API routes; check `backend/src/routes/index.ts` for mounts.

## App guides

- [backend.instructions.md](instructions/backend.instructions.md)
- [frontend.instructions.md](instructions/frontend.instructions.md)
- [admin.instructions.md](instructions/admin.instructions.md)
- [pos.instructions.md](instructions/pos.instructions.md)
