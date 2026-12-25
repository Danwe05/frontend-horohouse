// The site map: only addresses that really show something, each once per language. Dates are the real
// ones (a date that changes on every visit makes search engines ignore them all).
import { articleLang, type ArticleLang } from '@/lib/article-lang';
import type { MetadataRoute } from 'next';
import { landingPath } from '@/lib/landing';
import { allListings, allSpots, listingPath, newest, SITE } from '@/lib/seo/listings';

// Made on request from the listings kept in memory: quick, and never frozen by a failed build
export const dynamic = 'force-dynamic';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
// Arabic is left out: most of its pages still show English text
const LANGS = ['fr', 'en'] as const;
const PLAIN = ['/agents', '/students/roommates', '/students/scholarships', '/languages', '/essentials', '/about', '/support', '/fees'];
const xml = (s: string) => s.replace(/&(?!amp;)/g, '&amp;');

async function articles(): Promise<{ slug: string; lang: ArticleLang; date?: string; image?: string }[]> {
  const out: { slug: string; lang: ArticleLang; date?: string; image?: string }[] = [];
  try {
    for (let page = 1, pages = 1; page <= pages && page <= 20; page++) {
      const r = await fetch(`${API}/insights?limit=100&page=${page}`, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(10_000) });
      if (!r.ok) break;
      const d = await r.json();
      for (const a of d?.data ?? []) if (a?.slug && !a.seo?.noIndex) out.push({ slug: a.slug, lang: articleLang(a), date: a.publishedAt, image: a.coverImage?.url });
      pages = d?.meta?.totalPages ?? 1;
    }
  } catch { /* the rest of the map is still useful */ }
  return out;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [listings, posts] = await Promise.all([
    allListings().catch((e) => { console.error('[sitemap] listings', e); return []; }),
    articles(),
  ]);
  const entries: MetadataRoute.Sitemap = [];
  const add = (path: string, date?: Date | string, images?: string[]) => {
    const languages = { ...Object.fromEntries(LANGS.map((l) => [l, `${SITE}/${l}${path}`])), 'x-default': `${SITE}/fr${path}` };
    for (const l of LANGS) entries.push({ url: `${SITE}/${l}${path}`, ...(date && { lastModified: new Date(date) }), alternates: { languages }, ...(images?.length && { images: images.map(xml) }) });
  };

  const latest = newest(listings);
  add('', latest);
  add('/properties', latest);
  for (const { spot, list } of allSpots(listings)) add(landingPath(spot), newest(list));
  add('/students', latest);
  add('/insights', posts[0]?.date);
  for (const p of PLAIN) add(p);
  for (const l of listings) add(listingPath(l), l.created, l.card.images);
  // An article is written in one language: only that page is listed
  for (const a of posts) entries.push({ url: `${SITE}/${a.lang}/insights/${a.slug}`, ...(a.date && { lastModified: new Date(a.date) }), ...(a.image && { images: [xml(a.image)] }) });
  return entries;
}
