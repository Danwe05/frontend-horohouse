// Error reporting (Sentry) for the website, shared by the browser, server and edge setups.
// Off unless NEXT_PUBLIC_SENTRY_DSN is set. Errors only; no session replays.
// Privacy: no user details, cookies, bodies or query strings, and emails / phone numbers in
// error text are masked.
import type { ErrorEvent, EventHint } from '@sentry/nextjs';

export const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;

const EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const PHONE = /\+?\d[\d\s.-]{7,}\d/g;
export function maskPersonal(text: string): string {
  return text.replace(EMAIL, '[email]').replace(PHONE, (m) => (m.replace(/\D/g, '').length >= 9 ? '[phone]' : m));
}

export function scrubEvent(event: ErrorEvent, _hint?: EventHint): ErrorEvent | null {
  if (event.request) {
    delete event.request.cookies;
    delete event.request.data;
    if (event.request.headers) {
      for (const key of Object.keys(event.request.headers)) {
        if (/authorization|cookie|token/i.test(key)) delete event.request.headers[key];
      }
    }
    if (event.request.query_string) event.request.query_string = '[removed]';
  }
  if (event.user) event.user = event.user.id ? { id: String(event.user.id) } : undefined;
  if (event.message) event.message = maskPersonal(event.message);
  for (const ex of event.exception?.values ?? []) {
    if (ex.value) ex.value = maskPersonal(ex.value);
  }
  return event;
}

export const sharedOptions = {
  dsn: SENTRY_DSN,
  enabled: !!SENTRY_DSN,
  environment: process.env.NEXT_PUBLIC_SENTRY_ENV || process.env.NODE_ENV,
  tracesSampleRate: 0,
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpBodies: [],
    urlQueryParams: false,
  },
  beforeSend: scrubEvent,
};
