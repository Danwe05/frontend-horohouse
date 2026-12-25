// Every public listing, in a light form, for what search engines read: landing pages, site map and the
// first rows of the home page. Read once every half hour; the previous copy is used while a new one loads.
import 'server-only';
import { unstable_cache } from 'next/cache';
import { toCard, type Card } from '@/lib/listing-card';
import type { Query } from '@/lib/listing-search';
import { KIND, KINDS, type Kind, type Spot } from '@/lib/landing';
import { buildPropertyPath } from '@/lib/propertyutils';
import { plainText, slugOf, townBySlug, townOf } from '@/lib/towns';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
export const SITE = 'https://www.horohouse.com';
/** Some rents were typed with a phone number stuck to the price: no real one is above this */
export const TOP_RENT = 10_000_000;

export interface Listing {
  id: string; slug?: string; created?: string; listingType: string; type: string; town: string | null; area?: string; areaKey?: string;
  featured: boolean; student: boolean; views: number; card: Card;
}

async function page(n: number): Promise<any> {
  const url = `${API}/properties?limit=500&page=${n}&sortBy=createdAt&sortOrder=desc`;
  const once = async () => {
    const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(20_000) });
    if (!r.ok) throw new Error(`listings ${r.status}`);
    return r.json();
  };
  return once().catch(once);
}

const load = unstable_cache(async (): Promise<Listing[]> => {
  const first = await page(1);
  const all: any[] = [...(first?.properties ?? [])];
  for (let n = 2; n <= Math.min(first?.totalPages ?? 1, 20); n++) all.push(...((await page(n))?.properties ?? []));
  if (!all.length) throw new Error('no listings'); // never kept as "HoroHouse is empty"
  const seen = new Set<string>();
  return all.flatMap((p): Listing[] => {
    const id = String(p._id);
    if (seen.has(id)) return [];
    seen.add(id);
    const town = townOf({ city: p.city, address: p.address, latitude: p.latitude, longitude: p.longitude });
    const key = plainText(p.neighborhood);
    // "Yaoundé" as the neighbourhood of Yaoundé, or two letters, say nothing
    const area = key.length > 2 && !townBySlug(key) && !/^(cameroun|cameroon)$/.test(key) ? String(p.neighborhood).trim() : undefined;
    const card = toCard({ ...p, city: town ?? p.city });
    return [{
      id, slug: p.slug || undefined, created: p.createdAt, listingType: String(p.listingType), type: String(p.type ?? ''), town,
      ...(area && { area, areaKey: slugOf(area) }), featured: !!p.isFeatured, student: !!p.isStudentFriendly, views: Number(p.viewsCount) || 0,
      card: { ...card, images: card.images.slice(0, 3) },
    }];
  });
}, ['seo-listings-2'], { revalidate: 1800 });

export const allListings = () => load();
/** A price nobody pays is a typing mistake: not repeated to search engines */
export const priceOk = (listingType: unknown, price: unknown) => Number(price) > 0 && !(listingType === 'rent' && Number(price) > TOP_RENT);
export const listingPath = (l: { id: string; slug?: string }) => buildPropertyPath(l.id, l.slug);

const ofKind = (l: Listing, k: Kind) => { const q = KIND[k].query; return l.listingType === q.listingType && (!q.propertyType || l.type === q.propertyType); };

export interface Count { key: string; name: string; n: number }
/** Everything the pages of one category can show */
export function pool(all: Listing[], kind: Kind): Listing[] {
  return all.filter((l) => l.town && ofKind(l, kind) && priceOk(l.listingType, l.card.price));
}
/** The town most listings of a neighbourhood are in: a few are saved under the wrong one */
function homeTown(all: Listing[], areaKey: string): string | null {
  const n = new Map<string, number>();
  for (const l of all) if (l.areaKey === areaKey && l.town) n.set(l.town, (n.get(l.town) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}
export function inSpot(all: Listing[], s: Spot): Listing[] {
  if (s.area && s.town && homeTown(all, s.area) !== s.town) return [];
  return pool(all, s.kind).filter((l) => (!s.town || l.town === s.town) && (!s.type || l.type === s.type) && (!s.area || l.areaKey === s.area));
}
function tally(list: Listing[], key: (l: Listing) => string | undefined | null, name: (l: Listing) => string): Count[] {
  const m = new Map<string, Count>();
  for (const l of list) { const k = key(l); if (!k) continue; const c = m.get(k); if (c) c.n++; else m.set(k, { key: k, name: name(l), n: 1 }); }
  return [...m.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
}
const cap = (s: string) => s.replace(/(^|[\s-])\p{Ll}/gu, (x) => x.toUpperCase());
export const towns = (list: Listing[]) => tally(list, (l) => l.town, (l) => l.town!);
export const types = (list: Listing[], k: Kind) => tally(list.filter((l) => l.type in KIND[k].types), (l) => l.type, (l) => l.type);
export const areas = (all: Listing[], list: Listing[]) => tally(list.filter((l) => l.areaKey && homeTown(all, l.areaKey) === l.town), (l) => l.areaKey, (l) => cap(l.area!));

/** Pages with next to nothing on them are not offered to search engines */
export const worthListing = (s: Spot, n: number) => n >= (s.area || s.type ? 3 : 1);

export function allSpots(all: Listing[]): { spot: Spot; list: Listing[] }[] {
  const out: { spot: Spot; list: Listing[] }[] = [];
  const add = (spot: Spot) => { const list = inSpot(all, spot); if (worthListing(spot, list.length)) out.push({ spot, list }); };
  for (const kind of KINDS) {
    const every = pool(all, kind);
    add({ kind });
    for (const t of types(every, kind)) add({ kind, type: t.key });
    for (const town of towns(every)) {
      const here = every.filter((l) => l.town === town.key);
      add({ kind, town: town.key });
      for (const t of types(here, kind)) add({ kind, town: town.key, type: t.key });
      for (const a of areas(all, here)) add({ kind, town: town.key, area: a.key });
    }
  }
  return out;
}
export const newest = (list: Listing[]) => { const t = Math.max(0, ...list.map((l) => Date.parse(l.created ?? '') || 0)); return t ? new Date(t) : undefined; };

/** The listings page's search, done here on the same data (home page rows) */
export function searchHere(all: Listing[], q: Query, limit: number): Card[] {
  const found = all.filter((l) => l.town
    && (!q.listingType || l.listingType === q.listingType) && (!q.propertyType || l.type === q.propertyType)
    && (!q.isStudentFriendly || l.student) && (!q.isFeatured || l.featured) && (!q.city || l.town === q.city)
    && (!q.maxPrice || l.card.price <= Number(q.maxPrice)));
  const by = (l: Listing) => (q.sortBy === 'price' ? l.card.price : q.sortBy === 'viewsCount' ? l.views : Date.parse(l.created ?? '') || 0);
  const dir = q.sortOrder === 'asc' ? 1 : -1;
  return found.sort((a, b) => dir * (by(a) - by(b))).slice(0, limit).map((l) => l.card);
}
