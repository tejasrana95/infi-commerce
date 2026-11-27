import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const REFRESH_COOKIE = 'infi_rt';
const THIRTY_DAYS = 60 * 60 * 24 * 30;

const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: THIRTY_DAYS,
};

/**
 * Persist the refresh token in an httpOnly cookie so it is never readable by
 * JavaScript and therefore cannot be exfiltrated by an XSS payload.
 */
export async function POST(request: NextRequest) {
    let refreshToken: unknown;
    try {
        ({ refreshToken } = await request.json());
    } catch {
        return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    if (typeof refreshToken !== 'string' || refreshToken.length < 20) {
        return NextResponse.json({ error: 'refreshToken is required' }, { status: 400 });
    }

    const response = NextResponse.json({ ok: true });
    response.cookies.set(REFRESH_COOKIE, refreshToken, cookieOptions);
    return response;
}

/** Clear the session cookie (logout). */
export async function DELETE() {
    const response = NextResponse.json({ ok: true });
    response.cookies.delete(REFRESH_COOKIE);
    return response;
}
