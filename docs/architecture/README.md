# Architecture documentation

Token-efficient design reference for humans and AI agents. Each document is self-contained, diagram-first, and links instead of repeating.

| Document | Covers |
| --- | --- |
| [system-overview.md](system-overview.md) | Runtime topology, ports, stores, request path, environments |
| [backend.md](backend.md) | Express layering, middleware order, route catalog, services, logging, payments |
| [frontend.md](frontend.md) | Storefront rendering, store resolution, templates, theming, caching, auth |
| [admin.md](admin.md) | Admin app structure, modules, API client, layout designer |
| [pos.md](pos.md) | POS app, Zustand stores, offline/sync, printing |
| [data-model.md](data-model.md) | MongoDB collection groups, tenant rules, relationships |
| [conventions.md](conventions.md) | Headers, naming, responses, errors, env, git, validation |
| [glossary.md](glossary.md) | Domain terms |

## How to use

1. New to the repo → read [system-overview.md](system-overview.md) → the app doc you touch.
2. Coding → [AGENTS.md](../../AGENTS.md) + the scoped `.github/instructions/*.instructions.md`.
3. Planning a feature → skills in [.github/skills/](../../.github/skills/).

## Maintenance rules

- Update docs only when behavior, conventions, or topology change — not for refactors that preserve behavior.
- Keep each document under ~150 lines. Prefer tables and diagrams over prose.
- Cite source paths so the docs stay verifiable.
- When code and docs disagree, code wins; fix the doc in the same change.
