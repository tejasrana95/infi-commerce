// Client-side Sentry initialization. Auto-loaded by Next.js; kept aligned with
// the hardened settings in `sentry.client.config.ts` (no PII, no session replay).
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";

// DSN is public by design (it is embedded in the client bundle regardless).
const SENTRY_DSN =
  process.env.NEXT_PUBLIC_SENTRY_DSN ||
  "https://706d6d38bf8f8403aff831f945a98d5a@o120091.ingest.us.sentry.io/4511630474674176";

Sentry.init({
  dsn: SENTRY_DSN,

  // 1.0 traces every navigation/request — far too expensive on the client.
  tracesSampleRate: 0.1,

  // Sentry logs are noisy and can capture PII — keep them off in the browser.
  enableLogs: false,

  // Session Replay disabled (streams DOM/form data and adds ~1MB+ client JS).
  // Keep both at literal 0 so the build plugin can tree-shake the Replay SDK.
  replaysSessionSampleRate: 0,
  replaysOnErrorSampleRate: 0,

  // Never attach cookies, headers or request bodies (customer PII).
  sendDefaultPii: false,

  ignoreErrors: [
    'Unable to store cookie',
    /hydration/i,
    /initial UI does not match/i,
    /text content does not match/i,
    /did not match/i,
    /reactjs\.org\/docs\/error-decoder\.html\?invariant=(418|423|425)/i,
  ],
  denyUrls: [/tawk\.to/i],
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
