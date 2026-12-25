// A saved search keeps the filters of the listings page that the server can match by itself.
import type { Query } from '@/lib/listing-search';

const NUMBERS = ['minPrice', 'maxPrice', 'bedrooms', 'bathrooms'] as const;
export interface SavedSearch {
  _id: string; name: string; searchCriteria: Record<string, any>;
  notificationFrequency: 'instant' | 'daily' | 'weekly' | 'never';
  isActive: boolean; resultsCount: number; newMatchingProperties?: string[]; createdAt: string;
}
export const FREQS = ['instant', 'daily', 'weekly', 'never'] as const;

export function criteriaOf(q: Query): Record<string, any> {
  const c: Record<string, any> = {};
  for (const k of ['city', 'listingType', 'propertyType']) if (q[k]) c[k] = q[k];
  for (const k of NUMBERS) if (Number(q[k]) > 0) c[k] = Number(q[k]);
  if (q.amenities) c.amenities = q.amenities.split(',');
  return c;
}
export function queryOf(c: Record<string, any> = {}): Query {
  const q: Query = {};
  for (const k of ['city', 'listingType', 'propertyType', ...NUMBERS]) if (c[k]) q[k] = String(c[k]);
  if (c.amenities?.length) q.amenities = c.amenities.join(',');
  return q;
}
/** "Douala · 50 000 to 150 000 FCFA · 2+ bedrooms" */
export function filtersLine(c: Record<string, any> = {}, lang: string, locale: string, typeName: (x: string) => string): string {
  const fr = lang === 'fr';
  const n = (v: number) => Number(v).toLocaleString(locale);
  const price = c.minPrice && c.maxPrice ? `${n(c.minPrice)} ${fr ? 'à' : 'to'} ${n(c.maxPrice)} FCFA` : c.maxPrice ? `${fr ? 'jusqu’à' : 'up to'} ${n(c.maxPrice)} FCFA` : c.minPrice ? `${fr ? 'dès' : 'from'} ${n(c.minPrice)} FCFA` : '';
  const kind = c.listingType === 'short_term' ? (fr ? 'Séjour' : 'Stay') : c.listingType === 'rent' ? (fr ? 'Location' : 'Rent') : c.listingType === 'event_hall' ? (fr ? 'Salle de fête' : 'Event hall') : '';
  return [
    c.city, kind, c.propertyType && typeName(c.propertyType), price,
    c.bedrooms && `${c.bedrooms}+ ${fr ? 'chambres' : 'bedrooms'}`, c.bathrooms && `${c.bathrooms}+ ${fr ? 'salles de bain' : 'bathrooms'}`,
    c.amenities?.length && (fr ? `${c.amenities.length} équipement${c.amenities.length > 1 ? 's' : ''}` : `${c.amenities.length} amenit${c.amenities.length > 1 ? 'ies' : 'y'}`),
  ].filter(Boolean).join(' · ') || (fr ? 'Tous les logements' : 'All places');
}
