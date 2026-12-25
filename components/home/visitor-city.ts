// The visitor's town, for the "near you" rows. Never asks for permission: the exact position is used
// only when it was already allowed, otherwise the connection gives the town.
const KEY = 'hh_user_location';
const KEEP = 10 * 60_000;
const KNOWN = ['Yaoundé', 'Douala', 'Garoua', 'Maroua', 'Bafoussam', 'Bamenda', 'Ngaoundéré', 'Bertoua', 'Ebolowa', 'Kribi', 'Kumba', 'Limbe', 'Buea', 'Dschang'];
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

function townOf(raw?: string): string | null {
  const c = plain(raw ?? '');
  if (!c) return null;
  return KNOWN.find((k) => c.includes(plain(k))) ?? raw!.trim();
}

const json = async (url: string) => (await fetch(url, { signal: AbortSignal.timeout(6000) })).json();

async function find(): Promise<string | null> {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    if (kept?.city && Date.now() - kept.ts < KEEP) return townOf(kept.city);
  } catch { /* private window */ }
  let town: string | null = null;
  try {
    const allowed = (await navigator.permissions?.query({ name: 'geolocation' as PermissionName }))?.state === 'granted';
    if (allowed) {
      const at = await new Promise<GeolocationPosition>((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, { timeout: 5000, maximumAge: 300_000 }));
      const d = await json(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${at.coords.latitude}&longitude=${at.coords.longitude}&localityLanguage=en`);
      town = townOf(d.city || d.locality || d.principalSubdivision);
    }
  } catch { /* fall back to the connection */ }
  if (!town) try { town = townOf((await json('https://ipapi.co/json/')).city); } catch { return null; }
  try { if (town) sessionStorage.setItem(KEY, JSON.stringify({ city: town, ts: Date.now() })); } catch { /* private window */ }
  return town;
}

let asked: Promise<string | null> | null = null;
/** The town, or null when it isn't known within about a second: the page doesn't wait longer */
export function visitorCity(): Promise<string | null> {
  asked ??= find().catch(() => null);
  return Promise.race([asked, new Promise<null>((r) => setTimeout(() => r(null), 1200))]);
}
/** A town that can have a row of its own; anywhere else (Paris, say) changes nothing on the page */
export const isOurTown = (town: string | null): town is string => !!town && KNOWN.includes(town);
