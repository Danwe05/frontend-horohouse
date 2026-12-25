// One listing. The address ends with its id (/properties/<slug>/<id>, /properties/<id>), or only a slug
// on links shared before ids were added.
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound, permanentRedirect } from 'next/navigation';
import { jsonLdHtml } from '@/lib/jsonLd';
import { KIND, kindOf, landingPath } from '@/lib/landing';
import { capital, typeName } from '@/lib/listing-details';
import { buildPropertyPath } from '@/lib/propertyutils';
import { priceOk, SITE } from '@/lib/seo/listings';
import { plainText, townBySlug, townOf } from '@/lib/towns';
import PropertyDetailClient from './PropertyDetailClient';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
type Params = { params: Promise<{ locale: string; slug: string[] }> };
type Search = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Null only when the listing doesn't exist. A server that doesn't answer is an error, never "not found": search engines forget pages that say so. */
async function fetchProperty(identifier: string): Promise<any> {
  const byId = /^[a-f0-9]{24}$/i.test(identifier);
  const url = `${API}/properties/${byId ? '' : 'slug/'}${encodeURIComponent(identifier)}`;
  const once = async () => {
    const res = await fetch(url, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(15_000) });
    if (res.ok || [400, 403, 404, 410].includes(res.status)) return res;
    throw new Error(`listing ${res.status}`);
  };
  const res = await once().catch(once);
  if (!res.ok) return null;
  const data = await res.json();
  const p = data?.property ?? data;
  return p?._id ? p : null;
}

const cut = (s: string, max: number) => (s.length <= max ? s : `${s.slice(0, s.lastIndexOf(' ', max - 1) > max / 2 ? s.lastIndexOf(' ', max - 1) : max - 1).replace(/[\s,;:.–-]+$/, '')}…`);
const n = (v: unknown) => (Number(v) > 0 ? Number(v) : 0);

/** What a listing says of itself, in words people search with */
function about(p: any, locale: string) {
  const fr = locale === 'fr', lang = fr ? 'fr' : 'en';
  const kind = kindOf(p.listingType, p.type);
  const town = townOf({ city: p.city, address: p.address, latitude: p.latitude, longitude: p.longitude });
  const key = plainText(p.neighborhood);
  const area = key.length > 2 && !townBySlug(key) ? capital(p.neighborhood) : '';
  // Some titles carry a phone number, stars or capitals only
  const raw = String(p.title ?? '').replace(/\+?\d[\d\s.-]{7,}\d/g, ' ').replace(/[\p{Extended_Pictographic}\uFE0F]/gu, ' ').replace(/\s+/g, ' ').trim();
  const name = capital(/\p{Ll}/u.test(raw) ? raw : raw.toLowerCase()) || typeName(p.type, lang);
  const type = typeName(p.type, lang);
  const said = ` ${plainText(name)} `;
  const known = [typeName(p.type, 'fr'), typeName(p.type, 'en')].some((t) => said.includes(` ${plainText(t)}`)) || /( chambre| studio| appartement| maison| villa| salle| hotel| room| apartment| house)/.test(said);
  const where = [area, town].filter((x): x is string => !!x && !said.includes(` ${plainText(x)} `)).join(', ');
  const rent = kind === 'rent', night = kind === 'stays' || kind === 'hotels';
  const price = priceOk(p.listingType, p.price)
    ? `${fr ? `${n(p.price).toLocaleString('fr-FR').replace(/\u202f/g, '\u00a0')} FCFA` : `FCFA ${n(p.price).toLocaleString('en-US')}`}${rent || p.pricingUnit === 'monthly' ? (fr ? '/mois' : '/month') : p.pricingUnit === 'weekly' ? (fr ? '/semaine' : '/week') : night ? (fr ? '/nuit' : '/night') : fr ? '/jour' : '/day'}` : '';
  const head = `${name}${known ? '' : `, ${type.toLowerCase()}`}${rent && !/(louer|location|rent)/.test(said) ? (fr ? ' à louer' : ' for rent') : ''}${where ? (fr ? ` à ${where}` : ` in ${where}`) : ''}`;
  const beds = n(p.amenities?.bedrooms ?? p.bedrooms), baths = n(p.amenities?.bathrooms ?? p.bathrooms);
  const facts = [beds && (fr ? `${beds} chambre${beds > 1 ? 's' : ''}` : `${beds} bedroom${beds > 1 ? 's' : ''}`), baths && (fr ? `${baths} salle${baths > 1 ? 's' : ''} de bain` : `${baths} bathroom${baths > 1 ? 's' : ''}`), n(p.area) && `${n(p.area)} m²`].filter(Boolean).join(', ');
  const place = [area, town].filter(Boolean).join(', ');
  const text = String(p.description ?? '').replace(/\s+/g, ' ').trim();
  return {
    fr, kind, town, area, name, type, price,
    title: `${head}${price ? ` · ${price}` : ''}`,
    description: cut([`${type}${place ? (fr ? ` à ${place}` : ` in ${place}`) : ''}${price ? ` · ${price}` : ''}.`, facts && `${facts}.`, text || (fr ? 'Photos, prix et contact direct sur HoroHouse.' : 'Photos, price and direct contact on HoroHouse.')].filter(Boolean).join(' '), 158),
    path: buildPropertyPath(String(p._id), p.slug),
  };
}

const photos = (p: any): string[] => (p.images ?? []).map((i: any) => (typeof i === 'string' ? i : i?.url)).filter(Boolean);
const wide = (u: string) => (u.includes('res.cloudinary.com') ? u.replace('/upload/', '/upload/f_jpg,q_auto,w_1200,h_630,c_fill/') : u);

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale, slug } = await params;
  const p = await fetchProperty(slug.at(-1)!);
  if (!p) return { title: locale === 'fr' ? 'Logement introuvable' : 'Listing not found', robots: { index: false, follow: false } };
  const a = about(p, locale);
  const at = (l: string) => `${SITE}/${l}${a.path}`;
  const photo = photos(p)[0];
  const image = photo ? wide(photo) : '/og-image.png';
  return {
    title: a.title, description: a.description,
    alternates: { canonical: at(locale), languages: { en: at('en'), fr: at('fr'), 'x-default': at('fr') } },
    openGraph: { type: 'website', siteName: 'HoroHouse', url: at(locale), locale: a.fr ? 'fr_FR' : 'en_US', title: a.title, description: a.description, images: [{ url: image, width: 1200, height: 630, alt: a.name }] },
    twitter: { card: 'summary_large_image', title: a.title, description: a.description, images: [image] },
  };
}

function crumbs(a: ReturnType<typeof about>, locale: string): { name: string; path: string }[] {
  const lang = a.fr ? 'fr' : 'en';
  if (!a.kind) return [];
  return [
    { name: KIND[a.kind].short[lang], path: `/${locale}${landingPath({ kind: a.kind })}` },
    ...(a.town ? [{ name: a.town, path: `/${locale}${landingPath({ kind: a.kind, town: a.town })}` }] : []),
  ];
}

const HOME: Record<string, string> = { apartment: 'Apartment', studio: 'Apartment', house: 'House', villa: 'House', duplex: 'House', room: 'Room', guesthouse: 'House' };
const HAS: [string, string][] = [['hasPool', 'Swimming pool'], ['hasGym', 'Gym'], ['hasSecurity', 'Security'], ['hasWifi', 'Wi-Fi'], ['hasInternet', 'Internet'], ['hasParking', 'Parking'], ['hasAirConditioning', 'Air conditioning'], ['hasKitchen', 'Kitchen'], ['hasGenerator', 'Generator'], ['hasTv', 'TV']];

function structured(p: any, a: ReturnType<typeof about>, locale: string, trail: { name: string; path: string }[]) {
  const url = `${SITE}/${locale}${a.path}`;
  const lat = Number(p.latitude ?? p.location?.coordinates?.[1]), lng = Number(p.longitude ?? p.location?.coordinates?.[0]);
  const beds = n(p.amenities?.bedrooms ?? p.bedrooms), baths = n(p.amenities?.bathrooms ?? p.bathrooms);
  const has = { ...(p.amenities ?? {}), ...(p.shortTermAmenities ?? {}) };
  const feats = HAS.filter(([k]) => has[k] === true).map(([, name]) => ({ '@type': 'LocationFeatureSpecification', name, value: true }));
  const address = { '@type': 'PostalAddress', ...(typeof p.address === 'string' && p.address && { streetAddress: p.address }), ...(a.town && { addressLocality: a.town }), ...(a.town && { addressCountry: 'CM' }) };
  const spot = {
    address, ...(lat && lng && { geo: { '@type': 'GeoCoordinates', latitude: lat, longitude: lng } }), ...(feats.length && { amenityFeature: feats }),
  };
  const rooms = { ...(beds && { numberOfBedrooms: beds }), ...(baths && { numberOfBathroomsTotal: baths }), ...(n(p.area) && { floorSize: { '@type': 'QuantitativeValue', value: n(p.area), unitCode: 'MTK' } }) };
  const words = { name: a.name, description: String(p.description ?? '').trim() || a.description, url, image: photos(p).slice(0, 10) };
  // Only real reviews, never a made-up score
  const score = n(p.reviewCount) && n(p.averageRating) ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: n(p.averageRating), reviewCount: n(p.reviewCount), bestRating: 5 } } : {};
  const offer = a.price ? { offers: { '@type': 'Offer', price: n(p.price), priceCurrency: p.currency || 'XAF', url, availability: p.isActive === false || (p.availability && p.availability !== 'active') ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock' } } : {};
  const guests = n(p.shortTermAmenities?.maxGuests);
  const main = a.kind === 'stays' || a.kind === 'hotels'
    ? {
        '@type': a.kind === 'hotels' ? 'Hotel' : 'VacationRental', '@id': `${url}#place`, identifier: String(p._id), ...words, ...spot, ...score, ...(a.price && { priceRange: a.price }),
        ...(a.kind === 'stays' && { containsPlace: { '@type': 'Accommodation', additionalType: p.type === 'room' ? 'PrivateRoom' : 'EntirePlace', ...rooms, ...(guests && { occupancy: { '@type': 'QuantitativeValue', value: guests } }), ...(feats.length && { amenityFeature: feats }) } }),
      }
    : a.kind === 'event-halls' ? { '@type': 'EventVenue', '@id': `${url}#place`, ...words, ...spot, ...score }
      : { '@type': 'RealEstateListing', '@id': `${url}#listing`, ...words, datePosted: p.createdAt, ...offer, about: { '@type': HOME[p.type] ?? 'Place', name: a.name, ...spot, ...(HOME[p.type] ? rooms : {}) } };
  const all = [{ name: 'HoroHouse', path: `/${locale}` }, ...trail, { name: a.name, path: `/${locale}${a.path}` }];
  return { '@context': 'https://schema.org', '@graph': [main, { '@type': 'BreadcrumbList', itemListElement: all.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, item: SITE + x.path })) }] };
}

export default async function PropertyPage({ params, searchParams }: Params & Search) {
  const { locale, slug } = await params;
  const p = await fetchProperty(slug.at(-1)!);
  if (!p) notFound();
  const a = about(p, locale);
  // An older address of the same home (street and title, or only the id) leads to its one address for good.
  // Not for a click inside the site: the page is already right, a second trip would only slow it down.
  if (`/properties/${slug.map((x) => { try { return decodeURIComponent(x); } catch { return x; } }).join('/')}` !== a.path && (await headers()).get('sec-fetch-dest') !== 'empty') {
    const q = new URLSearchParams(Object.entries(await searchParams).flatMap(([k, v]) => (Array.isArray(v) ? v : [v]).filter((x): x is string => x !== undefined).map((x) => [k, x]))).toString();
    permanentRedirect(`/${locale}${a.path}${q ? `?${q}` : ''}`);
  }
  const trail = crumbs(a, locale);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(structured(p, a, locale, trail)) }} />
      <PropertyDetailClient id={String(p._id)} initialData={p} trail={trail} />
    </>
  );
}
