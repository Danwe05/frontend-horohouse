'use client';

// The articles of the site: find one, write, publish, put it forward, delete.
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AdminShell, Tabs } from '@/components/admin/AdminShell';
import { RowMenu, type RowAction } from '@/components/admin/RowMenu';
import { Body, More, SearchBox, Tag, askForm, useLoad, usePages, useSlow, useTx, type Tone } from '@/components/admin/kit';
import { blackBtn, field } from '@/components/account/ui';
import { done, failed } from '@/components/feedback/notify';
import { CheckCircle2, Edit, Eye, Newspaper, Plus, Star, StarOff, Trash2 } from '@/components/icons';
import { Select } from '@/components/ui/controls';
import { sized } from '@/lib/img';
import { insightsAdminApi } from '@/lib/insights-api';
import { cn } from '@/lib/utils';
import type { InsightPost, PostStatus, PostType } from '@/types/insights';

const TONE: Record<PostStatus, Tone> = { published: 'good', draft: 'plain', review: 'wait', scheduled: 'plain', archived: 'bad' };
const TYPES: PostType[] = ['article', 'neighborhood_guide', 'market_report', 'fraud_alert', 'ai_insight'];
type Tab = 'all' | PostStatus;

export default function ArticlesPage() {
  const { tx, day, lang, locale } = useTx();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('all');
  const [type, setType] = useState('');
  const [sort, setSort] = useState('createdAt');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const q = useSlow(typed.trim());

  const stats = useLoad(() => insightsAdminApi.getStats());
  const list = usePages<InsightPost>(async (page) => {
    const r = await insightsAdminApi.getPosts({ status: tab === 'all' ? '' : tab, postType: type, q, sortBy: sort, sortOrder: 'desc', page, limit: 20 });
    return { items: r.data ?? [], total: r.meta?.total, pages: r.meta?.totalPages };
  }, `${tab}|${type}|${sort}|${q}`);

  const stateName: Record<PostStatus, string> = {
    published: tx('Published', 'Publié'), draft: tx('Draft', 'Brouillon'), review: tx('To review', 'À relire'), scheduled: tx('Scheduled', 'Programmé'), archived: tx('Archived', 'Archivé'),
  };
  const typeName: Record<PostType, string> = {
    article: tx('Article', 'Article'), neighborhood_guide: tx('Neighbourhood guide', 'Guide de quartier'), market_report: tx('Market report', 'Étude de marché'), fraud_alert: tx('Fraud alert', 'Alerte arnaque'), ai_insight: tx('AI insight', 'Analyse IA'),
  };
  const refresh = () => { list.reload(); stats.reload(); };
  const act = async (id: string, run: () => Promise<unknown>, en: string, fr: string) => {
    setBusy(id);
    try { await run(); done(en, fr); refresh(); } catch (e) { failed(e); } finally { setBusy(null); }
  };
  const remove = (p: InsightPost) => askForm({
    title: tx('Delete this article?', 'Supprimer cet article ?'), yes: tx('Delete', 'Supprimer'), danger: true, fields: [],
    body: <><b className="font-semibold text-ink">{p.title}</b><br />{p.status === 'published' ? tx('It will disappear from the site. This can’t be undone.', 'Il disparaîtra du site. C’est définitif.') : tx('This can’t be undone.', 'C’est définitif.')}</>,
    run: async () => { await insightsAdminApi.delete(p._id); done('Article deleted', 'Article supprimé'); refresh(); },
  });
  const when = (p: InsightPost) => (
    p.status === 'published' ? tx(`Published ${day(p.publishedAt)}`, `Publié le ${day(p.publishedAt)}`)
      : p.status === 'scheduled' ? tx(`Goes online ${day(p.scheduledAt)}`, `En ligne le ${day(p.scheduledAt)}`)
        : tx(`Created ${day(p.createdAt)}`, `Créé le ${day(p.createdAt)}`)
  );
  const editUrl = (p: InsightPost) => `/${lang}/dashboard/insights/new/${p._id}/edit`;
  const s = stats.data;
  const filtered = !!(q || type || tab !== 'all');

  return (
    <AdminShell
      title={tx('Articles', 'Articles')} area="content"
      sub={s ? tx(`${s.published} online, ${s.featured} featured, ${s.trending} trending.`, `${s.published} en ligne, ${s.featured} à la une, ${s.trending} en tendance.`) : tx('What people read on the site.', 'Ce que l’on lit sur le site.')}
      actions={<Link href={`/${lang}/dashboard/insights/new`} className={cn(blackBtn, 'h-11 px-5')}><Plus className="h-4 w-4" />{tx('Write an article', 'Écrire un article')}</Link>}
    >
      <Tabs<Tab> value={tab} onChange={setTab} items={[
        { key: 'all', label: tx('All', 'Tous'), count: s?.total },
        { key: 'published', label: tx('Published', 'Publiés'), count: s?.published },
        { key: 'draft', label: tx('Drafts', 'Brouillons'), count: s?.draft },
        { key: 'review', label: tx('To review', 'À relire'), count: s?.review },
        { key: 'scheduled', label: tx('Scheduled', 'Programmés'), count: s?.scheduled },
        { key: 'archived', label: tx('Archived', 'Archivés') },
      ]} />
      <div className="mb-6 flex flex-col gap-3 md:flex-row">
        <SearchBox value={typed} onChange={setTyped} placeholder={tx('Search by title', 'Chercher par titre')} className="md:max-w-none md:flex-1" />
        <div className="grid grid-cols-2 gap-3 md:flex">
          <Select value={type} onChange={(e) => setType(e.target.value)} aria-label={tx('Kind of article', 'Type d’article')} className={cn(field, 'rounded-full md:w-[210px]')}>
            <option value="">{tx('Every kind', 'Tous les types')}</option>
            {TYPES.map((k) => <option key={k} value={k}>{typeName[k]}</option>)}
          </Select>
          <Select value={sort} onChange={(e) => setSort(e.target.value)} aria-label={tx('Order', 'Ordre')} className={cn(field, 'rounded-full md:w-[210px]')}>
            <option value="createdAt">{tx('Newest first', 'Les plus récents')}</option>
            <option value="publishedAt">{tx('Last published', 'Derniers publiés')}</option>
            <option value="viewCount">{tx('Most read', 'Les plus lus')}</option>
            <option value="updatedAt">{tx('Last changed', 'Derniers modifiés')}</option>
          </Select>
        </div>
      </div>

      <Body of={list} none={!list.items?.length} art={filtered ? 'search' : 'clipboard'} empty={filtered ? tx('No article matches', 'Aucun article trouvé') : tx('No article yet', 'Aucun article')}>
        <ul className="divide-y divide-line">
          {list.items?.map((p) => {
            const views = p.viewCount ?? 0;
            const menu: RowAction[] = [
              { icon: Edit, text: tx('Edit', 'Modifier'), run: () => router.push(editUrl(p)) },
              ...(p.status === 'published' ? [{ icon: Eye, text: tx('See it on the site', 'Voir sur le site'), run: () => { window.open(`/${lang}/insights/${p.slug}`, '_blank', 'noopener'); } }] : []),
              ...(p.status !== 'published' && p.status !== 'archived' ? [{ icon: CheckCircle2, text: tx('Publish now', 'Publier maintenant'), run: () => void act(p._id, () => insightsAdminApi.publish(p._id), 'Article published', 'Article publié') }] : []),
              p.isFeatured
                ? { icon: StarOff, text: tx('Stop featuring', 'Retirer de la une'), run: () => void act(p._id, () => insightsAdminApi.toggleFeatured(p._id, false), 'No longer featured', 'Retiré de la une') }
                : { icon: Star, text: tx('Feature it', 'Mettre à la une'), run: () => void act(p._id, () => insightsAdminApi.toggleFeatured(p._id, true), 'Article featured', 'Article mis à la une') },
              { icon: Trash2, text: tx('Delete', 'Supprimer'), danger: true, run: () => remove(p) },
            ];
            return (
              <li key={p._id} className="flex gap-4 py-5 first:pt-0 sm:items-center sm:gap-5">
                <Link href={editUrl(p)} aria-label={`${tx('Edit', 'Modifier')} : ${p.title}`} className="h-[84px] w-[84px] shrink-0 overflow-hidden rounded-[18px] bg-surface-alt sm:h-[96px] sm:w-[144px]">
                  {p.coverImage?.url ? <img src={sized(p.coverImage.url, 300)} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center"><Newspaper className="h-7 w-7 text-ink-faint" /></span>}
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap gap-1.5">
                    <Tag tone={TONE[p.status]}>{stateName[p.status] ?? p.status}</Tag>
                    {p.isFeatured && <Tag>{tx('Featured', 'À la une')}</Tag>}
                    {p.isTrending && <Tag>{tx('Trending', 'Tendance')}</Tag>}
                  </div>
                  <h2 className="mt-1.5 line-clamp-2 text-[17px] font-bold leading-snug tracking-[-0.01em]"><Link href={editUrl(p)}>{p.title}</Link></h2>
                  <p className="mt-0.5 truncate text-[14px] text-ink-muted">{[p.author?.displayName, p.category?.name, typeName[p.postType]].filter(Boolean).join(' · ')}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ink-muted">
                    <span>{when(p)}</span>
                    <span className="inline-flex items-center gap-1.5"><Eye className="h-4 w-4" />{views.toLocaleString(locale)} {tx(views === 1 ? 'view' : 'views', views > 1 ? 'vues' : 'vue')}</span>
                    {!!p.readingTimeMinutes && <span>{p.readingTimeMinutes} {tx('min read', 'min de lecture')}</span>}
                  </p>
                </div>
                <RowMenu label={tx(`More for “${p.title}”`, `Plus pour « ${p.title} »`)} items={menu} busy={busy === p._id} />
              </li>
            );
          })}
        </ul>
        <More list={list} />
      </Body>
    </AdminShell>
  );
}
