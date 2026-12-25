// Addresses in Cameroon, from the map service.
export interface Spot { label: string; city: string; area: string; lat: number; lng: number }
const BOX = { minLat: 1.65, maxLat: 13.08, minLng: 8.49, maxLng: 16.19 };
/** Listings are in Cameroon for now: the same box as the server (api/src/common/geo.util.ts) */
export const inCameroon = (lat: unknown, lng: unknown) => {
  const a = Number(lat); const o = Number(lng);
  return a >= BOX.minLat && a <= BOX.maxLat && o >= BOX.minLng && o <= BOX.maxLng;
};

function toSpot(f: any): Spot | null {
  const [lng, lat] = (f?.geometry?.coordinates ?? f?.center ?? []).map(Number);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const all: any[] = [f, ...(f.context ?? [])];
  const of = (k: string): string => all.find((c) => String(c?.id ?? '').startsWith(`${k}.`))?.text ?? '';
  // "Douala" is the joint municipality and "Douala I" one part of it. A region is never a city.
  const city = of('joint_municipality') || of('municipality') || of('place') || of('locality');
  const area = of('neighbourhood') || of('place') || of('locality');
  return { label: String(f.place_name ?? '').replace(/, (Cameroun|Cameroon)$/, ''), city, area: area === city ? '' : area, lat, lng };
}

async function ask(what: string, extra: string, lang: string, signal?: AbortSignal): Promise<Spot[]> {
  const key = process.env.NEXT_PUBLIC_MAPTILER_API_KEY;
  if (!key) return [];
  const r = await fetch(`https://api.maptiler.com/geocoding/${what}.json?key=${key}&language=${lang}${extra}`, { signal });
  if (!r.ok) throw new Error('geocoding');
  return ((await r.json())?.features ?? []).map(toSpot).filter(Boolean) as Spot[];
}
export const searchSpots = (q: string, lang: string, signal?: AbortSignal) => ask(encodeURIComponent(q), '&country=cm&limit=6&autocomplete=true', lang, signal);
export const spotAt = async (lat: number, lng: number, lang: string, signal?: AbortSignal): Promise<Spot | null> => (await ask(`${lng},${lat}`, '', lang, signal))[0] ?? null;
