// What the home page shows for each category, like the app's home: its own rows, in the app's order,
// plus a few of the website's. Loaded together, so the page settles once instead of jumping row by row.
import { modeQuery, type Mode, type Query } from '@/lib/listing-search';
import type { Card } from '@/lib/listing-card';

type Words = [title: string, subtitle?: string];
export interface Row { key: string; en: Words; fr: Words; items: Card[]; href?: string; large?: boolean }
interface Plan { key: string; en: Words; fr: Words; find: Query; /** Listings-page search behind the title; false: no such page */ all?: Query | false; large?: boolean; /** Another category's listings */ other?: Mode }

const NEW: Query = { sortBy: 'createdAt', sortOrder: 'desc' };
const SEEN: Query = { sortBy: 'viewsCount', sortOrder: 'desc' };
const CHEAP: Query = { sortBy: 'price', sortOrder: 'asc' };
const LIMIT = 12;
// A few rents were typed with a phone number stuck to the price: no real one is above this
const TOP_RENT = '10000000';

const featured = (en: string, fr: string): Plan => ({ key: 'featured', en: [en, 'Highlighted on HoroHouse'], fr: [fr, 'Mis en avant sur HoroHouse'], find: { isFeatured: 'true' }, all: false, large: true });

const PLANS: Record<Mode, Plan[]> = {
  short_term: [
    featured('Featured stays', 'Séjours à la une'),
    { key: 'new', en: ['New on HoroHouse', 'Just listed'], fr: ['Nouveau sur HoroHouse', 'Tout juste publiés'], find: NEW },
    { key: 'popular', en: ['Popular stays', 'The ones people open most'], fr: ['Séjours populaires', 'Ceux que les gens ouvrent le plus'], find: SEEN },
    { key: 'budget', en: ['Under 20,000 FCFA a night', 'Good places, small prices'], fr: ['Moins de 20 000 FCFA la nuit', 'De bons logements à petit prix'], find: { ...SEEN, maxPrice: '20000' } },
    { key: 'studio', en: ['Studios for one or two', 'Simple, private, easy to book'], fr: ['Studios pour une ou deux personnes', 'Simples, privés, faciles à réserver'], find: { ...SEEN, propertyType: 'studio' } },
  ],
  hotel: [
    featured('Featured hotels', 'Hôtels à la une'),
    { key: 'popular', en: ['Popular hotels', 'The ones people open most'], fr: ['Hôtels populaires', 'Ceux que les gens ouvrent le plus'], find: SEEN },
    { key: 'new', en: ['New hotels', 'Just listed'], fr: ['Nouveaux hôtels', 'Tout juste publiés'], find: NEW },
    { key: 'also', en: ['Also by the night', 'Apartments, studios and guesthouses'], fr: ['Aussi à la nuit', 'Appartements, studios et maisons d’hôtes'], find: SEEN, other: 'short_term' },
  ],
  rent: [
    featured('Featured rentals', 'Locations à la une'),
    { key: 'new', en: ['New rentals', 'Just listed'], fr: ['Nouvelles locations', 'Tout juste publiées'], find: NEW },
    { key: 'budget', en: ['Under 100,000 FCFA a month', 'Lowest rents first'], fr: ['Moins de 100 000 FCFA par mois', 'Les loyers les plus bas d’abord'], find: { ...CHEAP, maxPrice: '100000' } },
    { key: 'popular', en: ['Popular rentals', 'The ones people open most'], fr: ['Locations populaires', 'Celles que les gens ouvrent le plus'], find: SEEN },
    { key: 'villa', en: ['Villas with room for everyone', 'For families and shared living'], fr: ['Des villas pour toute la famille', 'De l’espace pour vivre ensemble'], find: { ...SEEN, propertyType: 'villa' } },
    { key: 'office', en: ['Offices', 'A place for your business'], fr: ['Bureaux', 'Un local pour votre activité'], find: { ...SEEN, propertyType: 'office' } },
  ],
  event_hall: [
    featured('Featured halls', 'Salles à la une'),
    { key: 'popular', en: ['Popular halls', 'The ones people open most'], fr: ['Salles populaires', 'Celles que les gens ouvrent le plus'], find: SEEN },
    { key: 'new', en: ['New event halls', 'Just listed'], fr: ['Nouvelles salles', 'Tout juste publiées'], find: NEW },
    { key: 'also', en: ['A place for your guests to sleep', 'Stays by the night'], fr: ['Où loger vos invités', 'Des logements à la nuit'], find: SEEN, other: 'short_term' },
  ],
  student: [
    featured('Featured student homes', 'Logements étudiants à la une'),
    { key: 'budget', en: ['Budget friendly', 'Lowest rents first'], fr: ['Petits budgets', 'Les loyers les plus bas d’abord'], find: CHEAP },
    { key: 'new', en: ['New for students', 'Just listed'], fr: ['Nouveau pour les étudiants', 'Tout juste publiés'], find: NEW },
    { key: 'also', en: ['Studios to rent', 'Lowest rents first'], fr: ['Studios à louer', 'Les loyers les plus bas d’abord'], find: { ...CHEAP, propertyType: 'studio' }, other: 'rent' },
  ],
};

const IN: Record<Mode, [en: string, fr: string]> = {
  short_term: ['Stays in', 'Séjours à'], hotel: ['Hotels in', 'Hôtels à'], rent: ['Homes to rent in', 'Logements à louer à'],
  event_hall: ['Event halls in', 'Salles de fête à'], student: ['Student homes in', 'Logements étudiants à'],
};
const ALL: Record<Mode, [en: Words, fr: Words]> = {
  short_term: [['Places to stay', 'By the night'], ['Séjours', 'À la nuit']],
  hotel: [['Hotels on HoroHouse', 'Rooms by the night'], ['Les hôtels sur HoroHouse', 'Des chambres à la nuit']],
  rent: [['Homes to rent', 'By the month'], ['Logements à louer', 'Au mois']],
  event_hall: [['Event halls on HoroHouse', 'Book by the slot'], ['Les salles sur HoroHouse', 'À réserver par créneau']],
  student: [['Student homes', 'Rooms and studios that suit students'], ['Logements étudiants', 'Des chambres et studios pour étudiants']],
};
const BIG = ['Yaoundé', 'Douala'];

const hrefOf = (q: Query) => `/properties?${new URLSearchParams(q)}`;
/** How a row's homes are found: by the API in the browser, in the kept listings when the page is first made */
export type Find = (q: Query, limit: number) => Card[] | Promise<Card[]>;
const search = async (find: Find, q: Query): Promise<Card[]> => {
  const capped = q.listingType === 'rent' && !q.maxPrice ? { ...q, maxPrice: TOP_RENT } : q;
  const cards = await find(capped, LIMIT);
  // A row opens on real photos: homes without one come last
  return [...cards.filter((c) => c.images.length), ...cards.filter((c) => !c.images.length)];
};

/** Drops rows that would only repeat the ones above; with a handful of listings, one row shows them all */
export function arrange(mode: Mode, rows: Row[]): Row[] {
  const own = rows.filter((r) => r.key !== 'also');
  const every = new Map(own.flatMap((r) => r.items).map((c) => [c.id, c]));
  const also = rows.filter((r) => r.key === 'also').map((r) => ({ ...r, items: r.items.filter((c) => !every.has(c.id)) })).filter((r) => r.items.length > 0);
  if (every.size <= 4) {
    const [en, fr] = ALL[mode];
    return [...(every.size ? [{ key: 'all', en, fr, items: [...every.values()], href: hrefOf(modeQuery(mode)) }] : []), ...also];
  }
  const shown = new Set<string>();
  const kept = own.filter((r) => {
    const fresh = r.items.filter((c) => !shown.has(c.id)).length;
    const keep = r.key === 'featured' ? r.items.length >= 2 : fresh >= Math.min(3, r.items.length) && r.items.length > 0;
    if (keep) r.items.forEach((c) => shown.add(c.id));
    return keep;
  });
  return [...kept, ...also];
}

export async function buildRows(mode: Mode, find: Find, town: () => Promise<string | null>): Promise<Row[]> {
  const base = modeQuery(mode);
  let failed = 0; let asked = 0;
  const ask = (q: Query) => { asked++; return search(find, q).catch(() => { failed++; return [] as Card[]; }); };
  const inTown = async (city: string, near: boolean): Promise<Row> => {
    const here = { ...base, city };
    return { key: `in-${city}`, en: [`${IN[mode][0]} ${city}`, near ? 'Close to where you are' : undefined], fr: [`${IN[mode][1]} ${city}`, near ? 'Près de vous' : undefined], items: await ask({ ...here, ...SEEN }), href: hrefOf(here) };
  };
  const towns = async (): Promise<Row[]> => {
    const mine = await town();
    const list = [...new Set([...(mine ? [mine] : []), ...BIG])];
    const rows = (await Promise.all(list.map((c) => inTown(c, c === mine)))).filter((r) => r.items.length > 0);
    return rows.slice(0, 2);
  };
  const [near, ...rest] = await Promise.all([
    towns(),
    ...PLANS[mode].map(async (p): Promise<Row[]> => {
      const q = { ...(p.other ? modeQuery(p.other) : base), ...p.find };
      return [{ key: p.key, en: p.en, fr: p.fr, large: p.large, items: await ask(q), href: p.all === false ? undefined : hrefOf(q) }];
    }),
  ]);
  if (failed === asked) throw new Error('offline');
  // The visitor's town first, as in the app; the second town further down
  const others = rest.flat();
  return arrange(mode, [...near.slice(0, 1), ...others.slice(0, 2), ...near.slice(1), ...others.slice(2)]);
}
