// Tells this site's server who is signed in, so it can refuse admin pages itself. The token is
// checked with the API first, then kept in a cookie that page scripts can't read.
import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, tokenFrom, whoIs } from '@/lib/session-check';

const cookie = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/' };

/** Only our own pages may set or clear the session */
function ours(req: NextRequest) {
  const site = req.headers.get('sec-fetch-site');
  if (site) return site === 'same-origin';
  const origin = req.headers.get('origin');
  try { return !!origin && new URL(origin).host === req.headers.get('host'); } catch { return false; }
}

const expiry = (token: string): number => {
  try { return Number(JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).exp) || 0; } catch { return 0; }
};

export async function POST(req: NextRequest) {
  if (!ours(req)) return NextResponse.json({ ok: false }, { status: 403 });
  const body = await req.json().catch(() => null);
  const sent = typeof body?.token === 'string' ? body.token : null;
  const token = sent ?? tokenFrom(req.cookies);
  const who = await whoIs(token, true);
  if (!who || !token) {
    const res = NextResponse.json({ ok: false }, { status: 401 });
    res.cookies.set(SESSION_COOKIE, '', { ...cookie, maxAge: 0 });
    return res;
  }
  const res = NextResponse.json(who, { headers: { 'Cache-Control': 'no-store' } });
  if (sent) res.cookies.set(SESSION_COOKIE, sent, { ...cookie, maxAge: Math.max(60, Math.floor(expiry(sent) - Date.now() / 1000)) });
  return res;
}

export async function DELETE(req: NextRequest) {
  if (!ours(req)) return NextResponse.json({ ok: false }, { status: 403 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, '', { ...cookie, maxAge: 0 });
  return res;
}
