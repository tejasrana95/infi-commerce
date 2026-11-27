---
applyTo: "pos/**/*.ts, pos/**/*.tsx, pos/**/*.css"
---

# POS terminal (Next.js 16 + MUI 7 + Zustand)

Full design: [docs/architecture/pos.md](../../docs/architecture/pos.md).

## Structure

```
src/app/(pos)/        # authenticated POS shell/routes
src/app/login/        # terminal login
src/app/offline/      # offline fallback page
src/store/            # Zustand stores: cart, session, hold, offline, sync, ui
src/lib/pwa/          # service worker / offline helpers
src/services/         # API services
src/components/atoms|molecules|organisms|products|layout|auth|pwa
src/contexts/
```

## Conventions

- State belongs in the existing Zustand stores (`src/store/*`); do not add a second state library or duplicate cart/session state in React context.
- Send `x-channel: POS` on API calls; POS endpoints are mounted under `/api/pos` and `/api/pos-payment` (see `backend/src/routes/pos*.routes.ts`).
- Offline-first: mutations should tolerate disconnection. Use the `offline`/`sync` stores and PWA helpers; do not block the UI on network availability.
- Barcode/QR: `@zxing/*`, `html5-qrcode`, `react-qr-code`.
- Printing: `react-to-print`.
- Use MUI + Tailwind (`tailwind-merge`/`clsx`); match existing component patterns.
- Use `@/*` alias.

## Validation

- `npm run lint` in `pos/`.
- `npm run build` for type/route changes. Production start uses the standalone server on port 6106.
