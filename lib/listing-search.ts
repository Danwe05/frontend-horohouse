// The listings page's address is its search. These read it the same way on the server and in the browser.
import type { ArtName } from '@/components/brand/Art';

export type Mode = 'short_term' | 'hotel' | 'rent' | 'event_hall' | 'student';
export type Query = Record<string, string>;

/** The app's home categories, in the app's order and with its illustrations */
export const MODES: { key: Mode; art: ArtName; href: string; en: string; fr: string }[] = [
  { key: 'short_term', art: 'suitcase', href: '/properties?listingType=short_term', en: 'Stays', fr: 'Séjours' },
  { key: 'hotel', art: 'hotel', href: '/properties?listingType=short_term&propertyType=hotel', en: 'Hotels', fr: 'Hôtels' },
  { key: 'rent', art: 'key', href: '/properties?listingType=rent', en: 'Rent', fr: 'Location' },
  { key: 'event_hall', art: 'balloons', href: '/properties?listingType=event_hall', en: 'Event halls', fr: 'Salles de fête' },
  { key: 'student', art: 'cap', href: '/students', en: 'Students', fr: 'Étudiants' },
];

/** What the search asks the server to keep, for each category */
export const modeQuery = (m: Mode): Query =>
  m === 'hotel' ? { listingType: 'short_term', propertyType: 'hotel' } : m === 'student' ? { isStudentFriendly: 'true' } : { listingType: m };

export function modeOf(q: Query): Mode | null {
  if (q.isStudentFriendly === 'true') return 'student';
  if (q.listingType === 'short_term') return q.propertyType === 'hotel' ? 'hotel' : 'short_term';
  return q.listingType === 'rent' || q.listingType === 'event_hall' ? q.listingType : null;
}

const KEYS = ['listingType', 'propertyType', 'isStudentFriendly', 'city', 'neighborhood', 'minPrice', 'maxPrice', 'bedrooms', 'bathrooms', 'minGuests', 'amenities', 'checkIn', 'checkOut', 'sortBy', 'sortOrder'];
// Names used by older links
const OLD: Record<string, string> = { guests: 'minGuests', minBedrooms: 'bedrooms', minBathrooms: 'bathrooms' };

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const ACCENTED = ['Yaoundé', 'Ngaoundéré', 'Édéa', 'Bafoussam', 'Douala'];
/** The server needs the exact spelling: "yaounde" → "Yaoundé" */
export function cityName(s: string): string {
  const c = s.split(',')[0].trim();
  return ACCENTED.find((x) => plain(x) === plain(c)) ?? c;
}

type Params = Record<string, string | string[] | undefined>;
export function readQuery(params: Params): Query {
  const q: Query = {};
  for (const [name, value] of Object.entries(params)) {
    const v = (Array.isArray(value) ? value.join(',') : value)?.trim();
    const k = OLD[name] ?? name;
    if (!v || !KEYS.includes(k)) continue;
    // Only equipment the server knows: anything else would always find nothing
    if (k === 'amenities') { const l = v.split(',').filter((a) => /^has[A-Z]\w+$|^furnished$/.test(a)); if (l.length) q.amenities = l.join(','); }
    else q[k] = k === 'city' ? cityName(v) : v;
  }
  if (params.hasPool === 'true' && !q.amenities) q.amenities = 'hasPool';
  return q;
}

export const queryHref = (locale: string, q: Query) => {
  const s = new URLSearchParams(Object.entries(q).filter(([, v]) => v)).toString();
  return `/${locale}/properties${s ? `?${s}` : ''}`;
};

export const PAGE_SIZE = 24;
/** Filters chosen by the visitor, beyond the category, the place and the dates */
export const filterCount = (q: Query) =>
  ['minPrice', 'maxPrice', 'bedrooms', 'bathrooms'].filter((k) => q[k]).length + (q.amenities?.split(',').length ?? 0) + (q.propertyType && q.propertyType !== 'hotel' ? 1 : 0);

/** One name per search, whatever the order of its words in the address */
export const queryKey = (q: Query) => KEYS.filter((k) => q[k]).map((k) => `${k}=${q[k]}`).join('&');

/**
 * Opens a search. On the listings page itself only the address changes, without a trip to the
 * server, so the new category shows at once; from anywhere else it is an ordinary page change.
 */
export function openSearch(router: { push: (href: string) => void }, href: string) {
  const to = new URL(href, window.location.origin);
  if (!/\/properties\/?$/.test(to.pathname) || to.pathname !== window.location.pathname) { router.push(href); return; }
  if (to.search !== window.location.search) window.history.pushState(null, '', to.pathname + to.search);
  window.scrollTo({ top: 0 });
}

export function searchTitle(lang: string, q: Query): string {
  const fr = lang === 'fr';
  const m = modeOf(q);
  const what = {
    short_term: fr ? 'Séjours' : 'Places to stay', hotel: fr ? 'Hôtels' : 'Hotels', rent: fr ? 'Logements à louer' : 'Homes to rent',
    event_hall: fr ? 'Salles de fête' : 'Event halls', student: fr ? 'Logements étudiants' : 'Student homes',
  };
  const name = m ? what[m] : fr ? 'Logements' : 'Places';
  return q.city ? `${name} ${fr ? 'à' : 'in'} ${q.city}` : `${name} ${fr ? 'au Cameroun' : 'in Cameroon'}`;
}
