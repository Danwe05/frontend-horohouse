// The lists of public articles, remembered for five minutes: the server that holds them can take seconds to answer.
// After that a visitor still gets the copy at once while a new one loads. A failure is never remembered.
import 'server-only';
import { unstable_cache } from 'next/cache';
import { cache } from 'react';
import { articleLang } from '@/lib/article-lang';
import { getInsightBySlug, getInsights } from '@/lib/insights-api';
import type { InsightCategory, InsightPost } from '@/types/insights';

const PER_PAGE = 13;
const MOST = 100; // the server gives no more at a time

/** Only what a card shows: the texts themselves are too heavy to keep */
const light = ({ content, contentText, seo, ...p }: any): InsightPost => p;
const all = unstable_cache(async (): Promise<InsightPost[]> => {
  const out: InsightPost[] = [];
  for (let page = 1, pages = 1; page <= pages && page <= 10; page++) {
    const r = await getInsights({ page, limit: MOST });
    out.push(...(r.data ?? []).map(light));
    pages = r.meta?.totalPages ?? 1;
  }
  return out;
}, ['articles-all-1'], { revalidate: 300 });

/** Those in the reader's language; all of them while there is none yet */
const inLang = (posts: InsightPost[], locale: string) => {
  const mine = posts.filter((p) => articleLang(p) === (locale === 'fr' ? 'fr' : 'en'));
  return mine.length ? mine : posts;
};

export async function articleList(locale: string, page: number, category?: string, q?: string) {
  const every = inLang(await all(), locale);
  const categories = [...new Map(every.filter((p) => p.category?.slug).map((p) => [p.category.slug, p.category])).values()] as InsightCategory[];
  // A search is asked for each time: there would be no end to the copies
  const found = q ? new Set(((await getInsights({ page: 1, limit: MOST, q })).data ?? []).map((p) => p._id)) : null;
  const posts = every.filter((p) => (!category || p.category?.slug === category) && (!found || found.has(p._id)));
  return { posts: posts.slice((page - 1) * PER_PAGE, page * PER_PAGE), pages: Math.max(1, Math.ceil(posts.length / PER_PAGE)), categories };
}

/** What to read next: same language, same subject first */
export async function relatedArticles(post: InsightPost, count = 3) {
  const others = (await all()).filter((p) => p.slug !== post.slug && articleLang(p) === articleLang(post));
  const same = (p: InsightPost) => (p.category?.slug === post.category?.slug ? 1 : 0);
  return others.sort((a, b) => same(b) - same(a)).slice(0, count);
}

/**
 * One article, always asked for: the server counts a reading each time it sends one. Once per page (the title
 * and the page both need it), and again if the server failed. Only a real "not found" gives null: a server
 * that doesn't answer must not make search engines forget the article.
 */
export const articleBySlug = cache(async (slug: string): Promise<InsightPost | null> => {
  const once = () => getInsightBySlug(slug).catch((e: any) => { if ([400, 404].includes(e?.response?.status)) return null; throw e; });
  return once().catch(once);
});
