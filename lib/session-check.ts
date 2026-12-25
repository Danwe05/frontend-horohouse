// Server only: asks the API who a sign-in token belongs to. The API reads the person from the
// database each time, so a removed role or a closed session shows here too.
import type { Who } from './access';

export const SESSION_COOKIE = 'hh_session';
/** access_token: the API's own cookie, present when the API is served from this site (cookie mode) */
export const tokenFrom = (cookies: { get(name: string): { value: string } | undefined }) =>
  cookies.get(SESSION_COOKIE)?.value || cookies.get('access_token')?.value || null;

const base = () => (process.env.API_PROXY_TARGET || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1').replace(/\/$/, '');

// A menu loads many pages at once: one question for all of them, and an answer good for 20 seconds
const seen = new Map<string, { at: number; who: Promise<Who | null> }>();
const KEEP = 20_000;

/** undefined: the API could not be asked (it is down, or too slow) */
export async function askWho(token: string | null, fresh = false): Promise<Who | null | undefined> {
  if (!token || token.length > 4096 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return null;
  const now = Date.now();
  const hit = seen.get(token);
  if (hit && !fresh && now - hit.at < KEEP) return hit.who;
  if (seen.size > 500) seen.clear();
  const who = ask(token);
  seen.set(token, { at: now, who });
  // Only answers are kept, not failures to ask
  who.catch(() => seen.delete(token));
  return who.catch(() => undefined);
}

/** Not being able to ask counts as no */
export const whoIs = async (token: string | null, fresh = false): Promise<Who | null> => (await askWho(token, fresh)) ?? null;

async function ask(token: string): Promise<Who | null> {
  const r = await fetch(`${base()}/auth/verify-token`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(8000) });
  if (r.status === 401 || r.status === 403) return null;
  if (!r.ok) throw new Error(`verify-token ${r.status}`);
  const { valid, user } = await r.json();
  if (!valid || typeof user?.role !== 'string') return null;
  return { role: user.role, staffPermissions: Array.isArray(user.staffPermissions) ? user.staffPermissions : [] };
}
