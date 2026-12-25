'use client';

// One article, set to be read: picture, text, homes it mentions, comments and what to read next
import Link from 'next/link';
import { toast } from 'sonner';
import { ArrowLeft, Share2 } from '@/components/icons';
import { blackBtn, Page, smallBtn } from '@/components/account/ui';
import { Art } from '@/components/brand/Art';
import PropertyCard from '@/components/property/PropertyCard';
import { Person } from '@/components/property/listing/parts';
import { useAppText } from '@/lib/app-text';
import { articleLang, categoryName } from '@/lib/article-lang';
import { sized } from '@/lib/img';
import { toCard } from '@/lib/listing-card';
import type { InsightPost } from '@/types/insights';
import ArticleComments from './ArticleComments';
import ArticleContent from './ArticleContent';
import { ARTICLE_TEXT, ArticleCard, articleDay } from './ArticlesPage';

export default function ArticleView({ post, related }: { post: InsightPost; related: InsightPost[] }) {
  const { lang, locale } = useAppText();
  const T = ARTICLE_TEXT[lang];
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: post.title, url });
      else { await navigator.clipboard.writeText(url); toast.success(T.copied); }
    } catch { /* closed by the person */ }
  };
  const narrow = 'mx-auto w-full max-w-[720px]';
  return (
    <Page>
      <article lang={articleLang(post)}>
        <header className={narrow}>
          <Link href={`/${lang}/insights`} aria-label={T.title} className="mb-6 flex h-10 w-10 items-center justify-center rounded-full bg-surface-hover transition-colors hover:bg-line"><ArrowLeft className="h-5 w-5" /></Link>
          <p className="text-[15px] text-ink-muted">
            {post.category?.name && <><Link href={`/${lang}/insights?category=${post.category.slug}`} className="font-semibold text-ink underline underline-offset-4">{categoryName(post.category, lang)}</Link> · </>}
            {T.min(Math.max(1, post.readingTimeMinutes || 1))}
          </p>
          <h1 className="mt-3 text-[32px] font-bold leading-[1.12] tracking-[-0.03em] md:text-[44px]">{post.title}</h1>
          {post.excerpt && <p className="mt-4 text-[18px] leading-7 text-ink-muted">{post.excerpt}</p>}
          <div className="mt-6 flex items-center gap-3">
            <Person name={post.author?.displayName || 'HoroHouse'} photo={post.author?.avatar} size={44} />
            <div className="min-w-0 flex-1"><p className="truncate text-[15px] font-semibold">{post.author?.displayName || 'HoroHouse'}</p><p className="text-[14px] text-ink-muted">{articleDay(post.publishedAt, locale)}</p></div>
            <button type="button" onClick={() => void share()} className={smallBtn}><Share2 className="h-[18px] w-[18px]" />{T.share}</button>
          </div>
        </header>
        {post.coverImage?.url && (
          <figure className="mx-auto mt-8 max-w-[960px]">
            <img src={sized(post.coverImage.url, 1600)} alt={post.coverImage.alt || ''} fetchPriority="high" className="aspect-[16/9] w-full rounded-[28px] bg-surface-hover object-cover" />
            {post.coverImage.caption && <figcaption className="mt-2 text-center text-[14px] text-ink-muted">{post.coverImage.caption}</figcaption>}
          </figure>
        )}
        <div className={`${narrow} mt-9`}>
          {post.content && <ArticleContent content={post.content} />}
          <div className="mt-12 flex items-center gap-5 rounded-[28px] bg-surface-alt p-6">
            <Art name="house-day" size={84} />
            <div><p className="text-[18px] font-bold tracking-[-0.02em]">{T.find}</p><p className="mt-0.5 text-[15px] text-ink-muted">{T.findSub}</p><Link href={`/${lang}/properties`} className={`${blackBtn} mt-4`}>{T.findCta}</Link></div>
          </div>
        </div>
      </article>
      {!!post.relatedListings?.length && (
        <section className="mt-14"><h2 className="mb-5 text-[22px] font-bold tracking-[-0.02em]">{T.homes}</h2>
          <div className="grid grid-cols-2 gap-x-3.5 gap-y-6 md:grid-cols-4 md:gap-x-5">{post.relatedListings.map((l) => <PropertyCard key={l._id} card={toCard(l)} />)}</div>
        </section>
      )}
      <div className={`${narrow} mt-14 border-t border-line pt-10`}><ArticleComments insightId={post._id} /></div>
      {!!related.length && (
        <section className="mt-14 border-t border-line pt-10"><h2 className="mb-6 text-[22px] font-bold tracking-[-0.02em]">{T.more}</h2>
          <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">{related.map((p) => <li key={p._id}><ArticleCard post={p} /></li>)}</ul>
        </section>
      )}
    </Page>
  );
}
