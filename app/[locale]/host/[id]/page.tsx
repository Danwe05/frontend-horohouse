// A host's, landlord's or agent's public page. Same address as in the app, so a shared link works on both.
import { cache, Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import HostPage, { type HostData } from '@/components/host/HostPage';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
type Params = { params: Promise<{ locale: string; id: string }> };

/** null: no such thing. Throws when the server can't be reached, so it isn't shown as "not found". */
async function get(path: string): Promise<any> {
  const r = await fetch(`${API}${path}`, { next: { revalidate: 300 }, signal: AbortSignal.timeout(15_000) });
  if (r.status === 404 || r.status === 400) return null;
  if (!r.ok) throw new Error(`${path} ${r.status}`);
  const d = await r.json();
  return d?.data ?? d;
}
const list = (r: any, key: string): any[] => (Array.isArray(r?.[key]) ? r[key] : Array.isArray(r) ? r : []);

const load = cache(async (id: string): Promise<HostData | null> => {
  if (!/^[a-f0-9]{24}$/i.test(id)) return null;
  const [person, host, homes, reviews] = await Promise.all([
    get(`/users/${id}`),
    get(`/users/hosts/${id}`).catch(() => null),
    get(`/users/agents/${id}/properties?page=1&limit=20`).catch(() => null),
    get(`/reviews/agent/${id}?page=1&limit=10`).catch(() => null),
  ]);
  if (!person?.name) return null;
  const hp = host?.hostProfile ?? {};
  const words = list(reviews, 'reviews').filter((r) => r?.reviewType === 'agent');
  const items = list(homes, 'properties');
  return {
    id, name: person.name, photo: person.profilePicture || undefined, role: String(person.role ?? ''), bio: hp.bio || person.bio || undefined,
    city: person.city || undefined, since: person.createdAt, languages: (Array.isArray(person.languages) ? person.languages : []).filter((x: unknown) => typeof x === 'string'),
    identity: !!(person.identityVerified || hp.identityVerified), email: !!person.emailVerified, phone: !!person.phoneVerified,
    superhost: !!hp.isSuperhost, badge: typeof hp.planBadge === 'string' ? hp.planBadge : undefined,
    rating: words.length ? words.reduce((s, r) => s + (Number(r.rating) || 0), 0) / words.length : 0, reviewCount: words.length,
    homes: items, homesTotal: Number(homes?.total) || items.length, reviews: words,
  };
});

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale, id } = await params;
  const fr = locale === 'fr';
  const h = await load(id).catch(() => null);
  if (!h) return { title: fr ? 'Profil' : 'Profile', robots: { index: false } };
  const description = fr ? `Les logements et avis de ${h.name}${h.city ? ` à ${h.city}` : ''} sur HoroHouse.` : `Homes and reviews from ${h.name}${h.city ? ` in ${h.city}` : ''} on HoroHouse.`;
  return {
    title: h.name, description, alternates: { canonical: `/${locale}/host/${id}` },
    openGraph: { title: h.name, description, ...(h.photo ? { images: [h.photo] } : {}) },
    // Only people with something listed belong in search engines
    ...(h.homes.length ? {} : { robots: { index: false, follow: true } }),
  };
}

export default async function Page({ params }: Params) {
  const host = await load((await params).id);
  if (!host) notFound();
  return <Suspense><HostPage host={host} /></Suspense>;
}
