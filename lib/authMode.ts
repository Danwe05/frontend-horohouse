/**
 * Cookie sessions for the website.
 *
 * Off (default): tokens in localStorage, sent as "Authorization: Bearer …" (as before).
 * On (NEXT_PUBLIC_AUTH_COOKIES=true): the API keeps the tokens in httpOnly cookies that page
 * scripts can't read, so an injected script can't steal a session. Turn it on only once the
 * API is served from the same site as the website (api.horohouse.com next to
 * www.horohouse.com): browsers don't send cookies to another site such as *.up.railway.app.
 *
 * www needs to read the API's cookie too (it guards the admin pages): set AUTH_COOKIE_DOMAIN to
 * .horohouse.com on the API at the same time, or admin pages answer "page not found" to everyone.
 *
 * In cookie mode localStorage only holds this marker where the token used to be, so the
 * existing "am I signed in / attach a token" code keeps working. The API reads the cookie
 * first, so the marker sent as a bearer value is simply ignored.
 */
export const COOKIE_AUTH = process.env.NEXT_PUBLIC_AUTH_COOKIES === 'true';
export const COOKIE_MARKER = 'cookie-session';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

let installed = false;

/**
 * In cookie mode, every browser request to the API carries the cookies and asks for cookie
 * sessions. Done once, here, so the many direct fetch() calls don't each need changing.
 */
export function installCookieAuth(): void {
  if (!COOKIE_AUTH || installed || typeof window === 'undefined') return;
  installed = true;
  let apiOrigin = '';
  try { apiOrigin = new URL(API_BASE, window.location.href).origin; } catch { return; }
  const original = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    let sameApi = false;
    try { sameApi = new URL(url, window.location.href).origin === apiOrigin; } catch { /* relative or odd URL */ }
    if (!sameApi) return original(input, init);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    headers.set('X-Auth-Mode', 'cookie');
    return original(input, { ...init, headers, credentials: 'include' });
  };
}

/** Settings for the axios clients that talk to the API */
export const axiosCookieConfig = COOKIE_AUTH
  ? { withCredentials: true, headers: { 'X-Auth-Mode': 'cookie' } }
  : {};

installCookieAuth();
