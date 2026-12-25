import type { Metadata } from 'next';
import ArticlesPage from '@/components/insights/ArticlesPage';
import { pageMeta } from '@/lib/pageMeta';
import { articleList } from '@/lib/seo/articles';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMeta(locale, { en: { title: 'Articles', description: 'Advice on renting, hosting and living in Cameroon.' }, fr: { title: 'Articles', description: 'Des conseils pour louer, accueillir et vivre au Cameroun.' } });
}

export default async function Page({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ category?: string; q?: string; page?: string }> }) {
  const [{ locale }, s] = await Promise.all([params, searchParams]);
  const page = Math.max(1, Math.floor(Number(s.page)) || 1);
  const list = await articleList(locale, page, s.category || undefined, s.q || undefined).catch(() => null);
  return <ArticlesPage posts={list?.posts ?? []} categories={list?.categories ?? []} q={s.q ?? ''} category={s.category ?? ''} page={page} pages={list?.pages ?? 1} failed={!list} />;
}
