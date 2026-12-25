// Where people go once signed in, and what the sign-in pages pass to each other.
import { safeRedirect } from '@/lib/safeRedirect';

/** Same as the app: owners land on their dashboard, everyone else on the home page */
export function homeFor(role: string | undefined, lang: string): string {
  return ['host', 'agent', 'landlord', 'admin'].includes(role ?? '') ? `/${lang}/dashboard` : `/${lang}`;
}

/** Accounts made with Google still owe a role and a phone number */
export function needsSetup(u?: { onboardingStatus?: string; phoneNumber?: string } | null): boolean {
  if (!u) return false;
  if (u.onboardingStatus && u.onboardingStatus !== 'completed') return true;
  return !!u.phoneNumber && /^(google|temp)_/.test(u.phoneNumber);
}

// Kept for this tab only: the page to come back to (Google sends people away and back), and the
// email already typed, which must not appear in an address
const NEXT = 'hh_after_login';
const EMAIL = 'hh_typed_email';
const put = (k: string, v: string) => { try { if (v) sessionStorage.setItem(k, v); else sessionStorage.removeItem(k); } catch { /* private window */ } };
const take = (k: string) => { try { const v = sessionStorage.getItem(k) ?? ''; sessionStorage.removeItem(k); return v; } catch { return ''; } };

export const keepNext = (path: string) => put(NEXT, safeRedirect(path, ''));
export const takeNext = () => safeRedirect(take(NEXT), '');
export const keepEmail = (email: string) => put(EMAIL, email.trim());
export const takeEmail = () => take(EMAIL);
