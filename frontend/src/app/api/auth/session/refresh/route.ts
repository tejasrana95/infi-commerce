import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export const dynamic = 'force-dynamic';

const REFRESH_COOKIE = 'infi_rt';
const THIRTY_DAYS = 60 * 60 * 24 * 30;
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: THIRTY_DAYS,
};

/**
 * Exchange the httpOnly refresh cookie for a fresh access token.
 * The refresh token is never returned to the browser — only the short-lived
 * access token is, and the cookie is rotated on every successful refresh.
 */
export async function POST() {
    const jar = await cookies();
    const refreshToken = jar.get(REFRESH_COOKIE)?.value;

    if (!refreshToken) {
        return NextResponse.json({ error: 'No active session' }, { status: 401 });
    }

    try {
        const res = await fetch(`${API_URL}/auth/customer/refresh`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken }),
            cache: 'no-store',
        });

        if (!res.ok) {
            const unauthorized = NextResponse.json({ error: 'Invalid session' }, { status: 401 });
            unauthorized.cookies.delete(REFRESH_COOKIE);
            return unauthorized;
        }

        const data = await res.json();
        const response = NextResponse.json({ accessToken: data.accessToken });

        if (typeof data.refreshToken === 'string' && data.refreshToken) {
            response.cookies.set(REFRESH_COOKIE, data.refreshToken, cookieOptions);
        }

        return response;
    } catch {
        return NextResponse.json({ error: 'Session refresh failed' }, { status: 502 });
    }
}
