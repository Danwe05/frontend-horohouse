import { buildCsp } from './lib/csp';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { match as matchLocale } from '@formatjs/intl-localematcher';
import Negotiator from 'negotiator';
import { canOpen, isAdminPage, ruleFor } from './lib/access';
import { fromAppPath } from './lib/app-paths';
import { askWho, tokenFrom, whoIs } from './lib/session-check';

const locales = ['en', 'fr', 'ar'];
// For visitors whose language is unknown, search engines included: French, as in the pages' "x-default"
const defaultLocale = 'fr';

function getLocale(request: NextRequest): string {
  // Many links carry no language: stay in the one of the page the person is on
  try {
    const from = new URL(request.headers.get('referer') ?? '');
    const seen = from.pathname.split('/')[1];
    if (from.host === request.headers.get('host') && locales.includes(seen)) return seen;
  } catch { /* no page before this one */ }

  // Then the language they last used
  const cookieLocale = request.cookies.get('NEXT_LOCALE')?.value;
  if (cookieLocale && locales.includes(cookieLocale)) {
    return cookieLocale;
  }

  // Use negotiator to determine locale from headers
  const negotiatorHeaders: Record<string, string> = {};
  request.headers.forEach((value, key) => (negotiatorHeaders[key] = value));

  const languages = new Negotiator({ headers: negotiatorHeaders }).languages();
  
  try {
    return matchLocale(languages, locales, defaultLocale);
  } catch (e) {
    return defaultLocale;
  }
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // // Exclude internal paths, static assets, and APIs
  if (
    (pathname.includes('.') && !isAdminPage(pathname)) || // Files with extensions (icons, images, sitemap.xml)
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.startsWith('/Flags')
  ) {
    return;
  }

  // Check if there is any supported locale in the pathname
  const pathnameIsMissingLocale = locales.every(
    (locale) => !pathname.startsWith(`/${locale}/`) && pathname !== `/${locale}`
  );

  // Redirect if there is no locale
  if (pathnameIsMissingLocale) {
    const locale = getLocale(request);

    // e.g. incoming is /products
    // The new URL is now /en/products
    const redirectUrl = new URL(
      `/${locale}${pathname === '/' ? '' : pathname}`,
      request.url
    );
    redirectUrl.search = request.nextUrl.search;
    // Nothing says which language this visitor wants (search engines never say): the answer is always the
    // French page, so it is given for good and both addresses count as one. The bare home page stays a
    // passing redirect: it is the address people know, and the one search engines show for the name.
    const unknown = pathname !== '/' && !request.headers.get('accept-language') && !request.headers.get('referer') && !request.cookies.has('NEXT_LOCALE');
    const response = NextResponse.redirect(redirectUrl, unknown ? 308 : 307);
    response.headers.set('Vary', 'Accept-Language, Cookie, Referer');
    return response;
  }

  // Extract the locale from the pathname to compute normalized path
  const localeMatch = pathname.match(/^\/([^\/]+)/);
  const currentLocale = localeMatch ? localeMatch[1] : defaultLocale;
  const normalizedPath = pathname.replace(new RegExp(`^/${currentLocale}`), '') || '/';

  // An address of the phone app: open the same thing here. The team's pages only for the team;
  // for anyone else they don't exist, as below.
  const here = fromAppPath(normalizedPath, request.nextUrl.search);
  const go = (to: string) => { const r = NextResponse.redirect(new URL(`/${currentLocale}${to === '/' ? '' : to}`, request.url)); r.headers.set('Cache-Control', 'no-store'); return r; };
  if (here && !isAdminPage(normalizedPath)) return go(here);
  if (here && canOpen(here.split('?')[0], await whoIs(tokenFrom(request.cookies)))) return go(here);

  // The dashboard is for people who are signed in: nothing of it is sent to anyone else. If the
  // API can't be asked right now, the page's own check (RoleGate) and the API still decide.
  if (!isAdminPage(pathname) && ruleFor(pathname).kind !== 'open' && (await askWho(tokenFrom(request.cookies))) === null) {
    return go(`/auth/login?redirect=${encodeURIComponent(pathname + request.nextUrl.search)}`);
  }

  // Create a response and set headers so they are available to Server Components
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-pathname', normalizedPath);

  // A fresh nonce per page view. Next reads the CSP from the request headers and puts the
  // nonce on its own scripts; the layout passes it to the Analytics script.
  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);

  // Admin pages: only for people the API confirms. Everyone else gets the same "page not found"
  // as for an address that doesn't exist, with nothing of the page in it.
  const refused = isAdminPage(pathname) && !canOpen(pathname, await whoIs(tokenFrom(request.cookies)));
  const response = refused
    ? NextResponse.rewrite(new URL(`/${currentLocale}/page-not-found`, request.url), { request: { headers: requestHeaders } })
    : NextResponse.next({ request: { headers: requestHeaders } });
  if (refused) response.headers.set('Cache-Control', 'no-store');
  response.headers.set('Content-Security-Policy', csp);
  // The Arabic pages still show English text: kept out of search engines, where they would be copies
  if (currentLocale === 'ar') response.headers.set('X-Robots-Tag', 'noindex, follow');
  // Remember the language for links from elsewhere (not for a page only loaded ahead)
  if (request.cookies.get('NEXT_LOCALE')?.value !== currentLocale && locales.includes(currentLocale) && !request.headers.has('next-router-prefetch')) {
    response.cookies.set('NEXT_LOCALE', currentLocale, { path: '/', maxAge: 31_536_000, sameSite: 'lax' });
  }
  return response;
}

export const config = {
  // Matcher ignoring `/_next/` and `/api/`
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)',
    // Admin addresses even with a dot in them, which the line above skips
    '/:locale(en|fr|ar)/dashboard/:path*',
    '/:locale(en|fr|ar)/admin/:path*',
  ],
};
