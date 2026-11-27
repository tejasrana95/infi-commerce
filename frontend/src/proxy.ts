import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Build a safe 301 redirect for legacy flat URLs (`/product/:slug` etc.).
 *
 * The slug comes straight from the request path, so it must not be allowed to
 * turn into a protocol-relative or absolute URL (e.g. `/product//evil.com` →
 * `//evil.com`). Slugs that start with a slash/backslash, or whose resolved URL
 * escapes our origin, are rejected so the request falls through to a normal
 * 404 instead of an off-host redirect.
 */
function legacySlugRedirect(request: NextRequest, prefix: string): NextResponse | null {
    const { pathname, search } = request.nextUrl;
    if (!pathname.startsWith(prefix)) return null;

    const slug = pathname.slice(prefix.length);
    if (!slug || slug.startsWith('/') || slug.startsWith('\\')) return null;

    const base = new URL(request.url);
    const target = new URL(`/${slug}${search}`, base);
    if (target.origin !== base.origin) return null;

    return NextResponse.redirect(target, 301);
}

export function proxy(request: NextRequest) {
    // --- 301 Redirects for Flat URLs ---
    // /product/:slug -> /:slug, /category/:slug -> /:slug, /page/:slug -> /:slug
    for (const prefix of ['/product/', '/category/', '/page/'] as const) {
        const redirect = legacySlugRedirect(request, prefix);
        if (redirect) return redirect;
    }
    // -----------------------------------

    // Check for nocache or purge query parameter (both supported)
    const nocache = request.nextUrl.searchParams.get('nocache');
    const purge = request.nextUrl.searchParams.get('purge');

    if (nocache === 'true' || purge === 'true') {
        // Create the response from NextResponse.next()
        const response = NextResponse.next();

        // Disable all caching when nocache=true is present
        response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
        response.headers.set('Pragma', 'no-cache');
        response.headers.set('Expires', '0');
        response.headers.set('X-Cache-Bypass', 'true');

        return response;
    }

    return NextResponse.next();
}

// Only run the proxy for the legacy URL prefixes it actually rewrites.
//
// The previous catch-all matcher also ran on every normal App Router request,
// including client `_rsc` soft navigations. With Next.js 16.2 that broad matcher
// is a known trigger for the server-side error
// "The router state header was sent but could not be parsed" (vercel/next.js
// #91723). Normal pages must not invoke the proxy; the `?nocache` data bypass is
// handled inside the page itself via `hasNoCacheParam`, so nothing is lost here.
export const config = {
    matcher: [
        '/product/:path*',
        '/category/:path*',
        '/page/:path*',
    ],
};
