# POS terminal

Next.js 16 App Router, React 19, MUI 7, Tailwind 4, Zustand. In-store point of sale with offline-first behavior.

## Structure

```
src/app/(pos)/            # authenticated POS shell (sale, cart, customers, …)
src/app/login/            # terminal login
src/app/offline/          # offline fallback
src/app/providers.tsx     # PWA + Store + User + Auth + Currency + Toast providers
src/store/                # Zustand stores (below)
src/services/             # api, barcode, indexedDB, print, sync, caches
src/lib/pwa/              # service-worker helpers
src/components/{atoms,molecules,organisms,products,layout,auth,pwa}
```

## Zustand stores (`src/store/`)

| Store | Responsibility |
| --- | --- |
| `cartStore.ts` | Line items, customer, pricing from API `pricing` object, discounts, totals, sounds |
| `sessionStore.ts` | POS session lifecycle |
| `holdStore.ts` | Held/suspended orders |
| `offlineStore.ts` | Online flag, queued requests, pending sync count (persisted) |
| `syncStore.ts` | Sync progress/state |
| `uiStore.ts` | UI state (drawers, dialogs, settings) |

Rules: keep cart/session state in these stores; do not duplicate it in React context. State is persisted with `zustand/middleware` where the store uses `persist`.

## Offline / sync

```mermaid
flowchart LR
  U[UI action] --> S{Zustand action}
  S -->|online| API[Backend /api/pos*]
  S -->|offline| Q[offlineStore queue]
  Q --> SY[sync.service / syncScheduler]
  SY -->|reconnect| API
  API --> IDB[(IndexedDB caches)]
```

- `services/indexedDB.service.ts` — local product/category cache.
- `services/sync.service.ts`, `syncScheduler.service.ts` — flush queued mutations.
- `services/productCache.service.ts`, `categoryCache.service.ts` — offline catalog.
- Service worker/PWA registration in `src/components/pwa/` and `src/lib/pwa/`.
- Never block a sale on network availability.

## API

- `src/services/api.ts` — POS API client; sends `x-channel: POS`.
- POS endpoints: `/api/pos`, `/api/pos-payment`, `/api/barcode`.
- Login returns session + store context; store is set dynamically after login.

## Hardware / device features

- Barcode: `@zxing/browser`, `@zxing/library`, `html5-qrcode`.
- QR display: `react-qr-code`.
- Printing: `react-to-print` + `services/print.service.ts`.
- Sounds: `src/utils/sounds`.

## Validation

```bash
npm run lint
npm run build
npm run start   # port 6106
```

`next.config.ts` enables React Compiler. Build copies `.next/static` and `public` into the standalone output.
