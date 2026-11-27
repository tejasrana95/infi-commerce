'use client';

import { useEffect } from 'react';

/**
 * Recovers from Next.js 16.2 client/server version skew.
 *
 * After a deploy, a browser holding the previous bundle can send a router-state
 * header the new server cannot parse ("The router state header was sent but
 * could not be parsed"). A single hard reload picks up the current bundle so
 * client and server agree again. Guarded via sessionStorage to avoid loops.
 */
const RELOAD_KEY = 'router-state-skew-reload';

function reloadOnce() {
    if (typeof window === 'undefined') return;
    try {
        const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
        if (Date.now() - last <= 10_000) return;
        sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    } catch {
        // sessionStorage may be unavailable (private mode) — reload anyway.
    }
    window.location.reload();
}

function isRouterStateError(message?: string): boolean {
    return !!message && message.includes('router state header');
}

export default function RouterStateSkewGuard() {
    useEffect(() => {
        const onError = (event: ErrorEvent) => {
            if (isRouterStateError(event?.message)) reloadOnce();
        };
        const onRejection = (event: PromiseRejectionEvent) => {
            const reason = event?.reason as { message?: string } | string | undefined;
            const message = typeof reason === 'string' ? reason : reason?.message;
            if (isRouterStateError(message)) reloadOnce();
        };

        window.addEventListener('error', onError);
        window.addEventListener('unhandledrejection', onRejection);
        return () => {
            window.removeEventListener('error', onError);
            window.removeEventListener('unhandledrejection', onRejection);
        };
    }, []);

    return null;
}
