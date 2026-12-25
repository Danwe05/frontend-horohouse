'use client';

// The articles: search, categories and a grid of cards. Everything chosen stays in the address.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { ChevronLeft, ChevronRight, Search } from '@/components/icons';
import { Empty, Page, smallBtn } from '@/components/account/ui';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Loader } from '@/components/brand/Loader';
import { Chips } from '@/components/dashboard/DashPage';
import { useAppText } from '@/lib/app-text';
import { categoryName } from '@/lib/article-lang';
import { sized } from '@/lib/img';
import { cn } from '@/lib/utils';
import type { InsightCategory, InsightPost } from '@/types/insights';

export const ARTICLE_TEXT = {
  en: { title: 'Articles', sub: 'Advice on renting, hosting and living in Cameroon.', search: 'Search articles', all: 'All', none: 'No article found', noneSub: 'Try other words or another category.', failed: 'Articles couldn’t be loaded', failedSub: 'Check your connection and try again.', retry: 'Try again', clear: 'See all articles', prev: 'Previous', next: 'Next', min: (n: number) => `${n} min read`, more: 'More articles', homes: 'Homes in this article', share: 'Share', copied: 'Link copied.', find: 'Looking for a place?', findSub: 'See the homes and stays open now.', findCta: 'See homes' },
  fr: { title: 'Articles', sub: 'Des conseils pour louer, accueillir et vivre au Cameroun.', search: 'Rechercher un article', all: 'Tous', none: 'Aucun article trouvé', noneSub: 'Essayez d’autres mots ou une autre catégorie.', failed: 'Impossible de charger les articles', failedSub: 'Vérifiez votre connexion et réessayez.', retry: 'Réessayer', clear: 'Voir tous les articles', prev: 'Précédent', next: 'Suivant', min: (n: number) => `${n} min de lecture`, more: 'D’autres articles', homes: 'Logements de cet article', share: 'Partager', copied: 'Lien copié.', find: 'Vous cherchez un logement ?', findSub: 'Voyez les logements et séjours disponibles.', findCta: 'Voir les logements' },
};
export const articleDay = (d: string | undefined, locale: string) => (d ? new Date(d).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }) : '');

export function ArticleCard({ post, big }: { post: InsightPost; big?: boolean }) {
  const { lang, locale } = useAppText();
  const T = ARTICLE_TEXT[lang];
  return (
    <Link href={`/${lang}/insights/${post.slug}`} className={cn('group block', big && 'md:grid md:grid-cols-2 md:items-center md:gap-10')}>
      <span className="block aspect-[16/10] overflow-hidden rounded-[24px] bg-surface-hover">
        {post.coverImage?.url ? <img src={sized(post.coverImage.url, big ? 1200 : 640)} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center"><ArtIcon name="clipboard" size={96} className="text-ink-faint" /></span>}
      </span>
      <span className={cn('block pt-4', big && 'md:pt-0')}>
        <span className="block text-[14px] text-ink-muted">{[post.category && categoryName(post.category, lang), T.min(Math.max(1, post.readingTimeMinutes || 1))].filter(Boolean).join(' · ')}</span>
        <span className={cn('mt-1 block font-bold leading-snug tracking-[-0.02em] group-hover:underline group-hover:underline-offset-4', big ? 'text-[24px] md:text-[34px] md:leading-[1.15]' : 'line-clamp-2 text-[18px]')}>{post.title}</span>
        <span className={cn('mt-2 line-clamp-2 text-[15px] leading-6 text-ink-muted', big && 'md:line-clamp-3 md:text-[16px]')}>{post.excerpt}</span>
        <span className="mt-2 block text-[14px] text-ink-muted">{articleDay(post.publishedAt, locale)}</span>
      </span>
    </Link>
  );
}

export default function ArticlesPage({ posts, categories, q, category, page, pages, failed }: { posts: InsightPost[]; categories: InsightCategory[]; q: string; category: string; page: number; pages: number; failed: boolean }) {
  const { lang } = useAppText();
  const T = ARTICLE_TEXT[lang];
  const router = useRouter();
  const [busy, start] = useTransition();
  const [words, setWords] = useState(q);
  useEffect(() => { setWords(q); }, [q]);
  const go = (to: { q?: string; category?: string; page?: number }) => {
    const p = new URLSearchParams();
    const next = { q, category, ...to };
    if (next.q) p.set('q', next.q);
    if (next.category) p.set('category', next.category);
    if (to.page && to.page > 1) p.set('page', String(to.page));
    start(() => router.push(`/${lang}/insights${p.size ? `?${p}` : ''}`));
  };

  return (
    <Page>
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1 className="text-[32px] font-bold leading-tight tracking-[-0.03em] md:text-[42px]">{T.title}</h1>
          <p className="mt-2 text-[16px] leading-6 text-ink-muted">{T.sub}</p>
        </div>
        <form role="search" onSubmit={(e) => { e.preventDefault(); go({ q: words.trim() }); }} className="flex h-[52px] w-full items-center gap-3 rounded-full border border-field px-5 focus-within:border-ink focus-within:ring-1 focus-within:ring-ink md:w-[340px]">
          {busy ? <Loader className="shrink-0" /> : <Search className="h-5 w-5 shrink-0" />}
          <input type="search" value={words} onChange={(e) => setWords(e.target.value)} placeholder={T.search} aria-label={T.search} className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink-faint" />
        </form>
      </div>
      {categories.length > 1 && <div className="mt-6"><Chips value={category} onChange={(c) => go({ category: c })} items={[{ key: '', label: T.all }, ...categories.map((c) => ({ key: c.slug, label: categoryName(c, lang) }))]} /></div>}

      <div className={cn('mt-9 transition-opacity', busy && 'opacity-50')}>
        {failed ? <Empty art="wifi" title={T.failed} sub={T.failedSub} action={T.retry} onClick={() => start(() => router.refresh())} />
          : !posts.length ? <Empty art="search" title={T.none} sub={T.noneSub} {...(q || category ? { action: T.clear, href: `/${lang}/insights` } : {})} />
            : (
              <>
                {page === 1 && <ArticleCard post={posts[0]} big />}
                <ul className={cn('grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3', page === 1 && posts.length > 1 && 'mt-12')}>
                  {posts.slice(page === 1 ? 1 : 0).map((p) => <li key={p._id}><ArticleCard post={p} /></li>)}
                </ul>
                {pages > 1 && (
                  <nav className="mt-12 flex items-center justify-center gap-3">
                    <button type="button" disabled={page <= 1 || busy} onClick={() => go({ page: page - 1 })} className={smallBtn}><ChevronLeft className="h-4 w-4" />{T.prev}</button>
                    <span className="text-[15px] text-ink-muted">{page} / {pages}</span>
                    <button type="button" disabled={page >= pages || busy} onClick={() => go({ page: page + 1 })} className={smallBtn}>{T.next}<ChevronRight className="h-4 w-4" /></button>
                  </nav>
                )}
              </>
            )}
      </div>
    </Page>
  );
}
