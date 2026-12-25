// The search pages with an address of their own: /rent/douala, /stays/yaounde/studio, /rent/yaounde/bastos.
// Search engines list these (an address with "?…" is treated as a copy of the plain one). Used on the
// server and in the browser, so nothing here loads data.
import { plainText, slugOf, townBySlug } from './towns';
import type { Query } from './listing-search';

export const KINDS = ['rent', 'stays', 'hotels', 'event-halls'] as const;
export type Kind = (typeof KINDS)[number];
type Two = { en: string; fr: string };

export const KIND: Record<Kind, { query: Query; name: Two; short: Two; types: Record<string, Two> }> = {
  rent: {
    query: { listingType: 'rent' },
    name: { en: 'Houses and apartments for rent', fr: 'Maisons et appartements à louer' }, short: { en: 'Homes to rent', fr: 'Locations' },
    types: {
      apartment: { en: 'Apartments for rent', fr: 'Appartements à louer' }, studio: { en: 'Studios for rent', fr: 'Studios à louer' },
      house: { en: 'Houses for rent', fr: 'Maisons à louer' }, villa: { en: 'Villas for rent', fr: 'Villas à louer' },
      room: { en: 'Rooms for rent', fr: 'Chambres à louer' }, office: { en: 'Offices for rent', fr: 'Bureaux à louer' },
    },
  },
  stays: {
    query: { listingType: 'short_term' },
    name: { en: 'Furnished apartments and short stays', fr: 'Appartements meublés et courts séjours' }, short: { en: 'Short stays', fr: 'Courts séjours' },
    types: {
      apartment: { en: 'Furnished apartments', fr: 'Appartements meublés' }, studio: { en: 'Furnished studios', fr: 'Studios meublés' },
      room: { en: 'Furnished rooms', fr: 'Chambres meublées' }, house: { en: 'Holiday homes', fr: 'Maisons de vacances' },
      villa: { en: 'Holiday villas', fr: 'Villas de vacances' }, guesthouse: { en: 'Guesthouses', fr: 'Maisons d’hôtes' },
    },
  },
  hotels: { query: { listingType: 'short_term', propertyType: 'hotel' }, name: { en: 'Hotels', fr: 'Hôtels' }, short: { en: 'Hotels', fr: 'Hôtels' }, types: {} },
  'event-halls': { query: { listingType: 'event_hall' }, name: { en: 'Event halls for hire', fr: 'Salles de fête à louer' }, short: { en: 'Event halls', fr: 'Salles de fête' }, types: {} },
};

export interface Spot { kind: Kind; town?: string; type?: string; /** Neighbourhood, as its address spells it */ area?: string }

/** /rent/douala/apartment, without the language */
export const landingPath = (s: Spot) => `/${[s.kind, s.town && slugOf(s.town), s.type ?? s.area].filter(Boolean).join('/')}`;

/** Reads the words of an address; null when they mean nothing */
export function readSpot(kind: Kind, words: string[] = []): Spot | null {
  if (words.length > 2) return null;
  const [a, b] = words.map((w) => { try { return decodeURIComponent(w); } catch { return w; } });
  if (!a) return { kind };
  if (!b && a in KIND[kind].types) return { kind, type: a };
  const town = townBySlug(a);
  if (!town) return null;
  if (!b) return { kind, town };
  return b in KIND[kind].types ? { kind, town, type: b } : { kind, town, area: slugOf(b) };
}

export function kindOf(listingType?: string, type?: string): Kind | null {
  if (listingType === 'short_term') return type === 'hotel' ? 'hotels' : 'stays';
  return listingType === 'rent' ? 'rent' : listingType === 'event_hall' ? 'event-halls' : null;
}
/** The landing page closest to a search of the listings page */
export function spotOfQuery(q: Query): Spot | null {
  const kind = kindOf(q.listingType, q.propertyType);
  if (!kind) return null;
  const town = q.city ? townBySlug(q.city) : null;
  if (q.city && !town) return null;
  const type = q.propertyType && q.propertyType in KIND[kind].types ? q.propertyType : undefined;
  return { kind, ...(town && { town }), ...(type ? { type } : town && q.neighborhood ? { area: slugOf(q.neighborhood) } : {}) };
}
/** The same search on the listings page, with its filters and map */
export const spotQuery = (s: Spot, areaName?: string): Query => ({
  ...KIND[s.kind].query, ...(s.type && { propertyType: s.type }), ...(s.town && { city: s.town }), ...(areaName && { neighborhood: areaName }),
});

export function spotTitle(s: Spot, lang: 'en' | 'fr', areaName?: string): string {
  const what = (s.type ? KIND[s.kind].types[s.type] : KIND[s.kind].name)[lang];
  const where = [areaName, s.town].filter(Boolean).join(', ');
  return lang === 'fr' ? `${what} ${where ? `à ${where}` : 'au Cameroun'}` : `${what} in ${where || 'Cameroon'}`;
}
export const samePlace = (a: unknown, b: unknown) => plainText(a) === plainText(b);
