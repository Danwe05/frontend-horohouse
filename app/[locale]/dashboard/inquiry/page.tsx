'use client';

// Questions about listings: those you received, and those you sent.
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Check, Search } from '@/components/icons';
import { Empty, LoginFirst, quietBtn, Skeleton, smallBtn, useSignedIn } from '@/components/account/ui';
import { Loader } from '@/components/brand/Loader';
import { Chips, DashPage } from '@/components/dashboard/DashPage';
import { Face, useNow } from '@/components/dashboard/home/parts';
import { done, failed } from '@/components/feedback/notify';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { ago, INQUIRY_WORDS, receivesInquiries, type InquiryStatus } from '@/lib/inquiries';
import { cn } from '@/lib/utils';

type Tab = 'all' | 'unread' | InquiryStatus;
type Box = 'received' | 'sent';
const TEXT = {
  en: {
    title: 'Inquiries', sub: 'Questions people ask about your listings.', mySub: 'What you asked hosts and agents, and their answers.', find: 'Search a name, a listing or a word', box: { received: 'Received', sent: 'Sent' } as Record<Box, string>,
    tabs: { all: 'All', unread: 'New', pending: 'To answer', responded: 'Answered', closed: 'Closed' } as Record<Tab, string>, waiting: 'Waiting', isNew: 'New', readAll: 'Mark all as read',
    none: 'No inquiry yet', noneSub: 'When someone asks about one of your listings, it shows up here.', noneMine: 'Ask a question on any listing: the answer comes back here.', browse: 'See listings', nothing: 'Nothing here', nothingSub: 'No inquiry matches this choice.', reset: 'Show all', failed: 'Your inquiries could not be loaded', more: 'Show more', answer: 'Answer: {x}',
  },
  fr: {
    title: 'Demandes', sub: 'Les questions posées sur vos annonces.', mySub: 'Ce que vous avez demandé aux hôtes et aux agents, et leurs réponses.', find: 'Chercher un nom, une annonce ou un mot', box: { received: 'Reçues', sent: 'Envoyées' } as Record<Box, string>,
    tabs: { all: 'Toutes', unread: 'Nouvelles', pending: 'À répondre', responded: 'Répondues', closed: 'Fermées' } as Record<Tab, string>, waiting: 'En attente', isNew: 'Nouvelle', readAll: 'Tout marquer comme lu',
    none: 'Aucune demande pour l’instant', noneSub: 'Quand quelqu’un pose une question sur une de vos annonces, elle apparaît ici.', noneMine: 'Posez une question sur une annonce : la réponse arrive ici.', browse: 'Voir les annonces', nothing: 'Rien ici', nothingSub: 'Aucune demande ne correspond à ce choix.', reset: 'Tout afficher', failed: 'Vos demandes n’ont pas pu être chargées', more: 'Voir plus', answer: 'Réponse : {x}',
  },
};
const plain = (s?: string) => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const TABS: Tab[] = ['all', 'unread', 'pending', 'responded', 'closed'];

export default function InquiriesPage() {
  const { ready, user } = useSignedIn();
  const { t, lang, locale } = useAppText();
  const T = TEXT[lang];
  const W = INQUIRY_WORDS[lang];
  const now = useNow();
  const uid = String(user?.id ?? user?._id ?? '');
  const receives = receivesInquiries(user?.role);
  const asked = useSearchParams().get('status')?.toLowerCase() as Tab | undefined;
  const [box, setBox] = useState<Box>('received');
  const [tab, setTab] = useState<Tab>(asked && TABS.includes(asked) ? asked : 'all');
  const [q, setQ] = useState('');
  const [data, setData] = useState<{ key: string; rows: any[]; page: number; pages: number } | null>(null);
  const [bad, setBad] = useState(false);
  const [busy, setBusy] = useState('');
  const received = receives && box === 'received';
  const key = uid && `${uid}:${received}`;

  const load = useCallback(async (page: number, still: () => boolean = () => true) => {
    setBad(false);
    try {
      const r: any = await apiClient.getMyInquiries({ page, limit: 100, ...(received ? {} : { userId: uid }) });
      if (!still()) return;
      const rows = (r?.inquiries ?? []).filter((x: any) => x?._id);
      setData((d) => ({ key, rows: page > 1 && d?.key === key ? [...d.rows, ...rows] : rows, page, pages: Number(r?.totalPages) || 1 }));
    } catch { if (still()) setBad(true); }
  }, [received, uid, key]);
  useEffect(() => {
    if (!uid) return;
    let on = true;
    void load(1, () => on);
    return () => { on = false; };
  }, [uid, load]);

  const rows = useMemo(() => (data && data.key === key ? data.rows : null), [data, key]);
  const isIn = (x: any, k: Tab) => k === 'all' || (k === 'unread' ? !x.isRead : x.status === k);
  const words = plain(q).split(/\s+/).filter(Boolean);
  const shown = (rows ?? []).filter((x) => isIn(x, tab) && words.every((w) => plain([x.userId?.name, x.agentId?.name, x.propertyId?.title, x.propertyId?.city, x.message, x.response].join(' ')).includes(w)));
  // An admin reads everyone's: opening one doesn't mark it for its agent
  const unread = received && user?.role !== 'admin' ? (rows ?? []).filter((x) => !x.isRead) : [];

  const readAll = async () => {
    setBusy('read');
    const ids: string[] = unread.map((x) => x._id);
    const ok = new Set<string>();
    let error: unknown;
    for (let i = 0; i < ids.length; i += 5) {
      await Promise.all(ids.slice(i, i + 5).map((x) => apiClient.markInquiryAsRead(x).then(() => { ok.add(x); }).catch((e) => { error = e; })));
    }
    setData((d) => d && { ...d, rows: d.rows.map((x) => (ok.has(x._id) ? { ...x, isRead: true } : x)) });
    if (ok.size < ids.length) failed(error); else done('All marked as read', 'Tout est marqué comme lu');
    setBusy('');
  };
  const more = async () => { setBusy('more'); await load((data?.page ?? 1) + 1); setBusy(''); };

  return (
    <DashPage title={T.title} sub={received || !user ? T.sub : T.mySub}
      actions={unread.length > 0 ? <button type="button" disabled={!!busy} onClick={() => void readAll()} className={smallBtn}>{busy === 'read' ? <Loader className="text-current" /> : <Check className="h-4 w-4" />}{T.readAll}</button> : undefined}>
      {ready && !user ? <LoginFirst art="mail" title={T.title} sub={T.sub} /> : (
        <>
          {receives && user?.role !== 'admin' && (
            <div className="mb-5 flex gap-7 border-b border-line" role="tablist">
              {(['received', 'sent'] as Box[]).map((k) => <button key={k} type="button" role="tab" aria-selected={box === k} onClick={() => { setBox(k); setTab('all'); }} className={cn('-mb-px border-b-2 pb-3 text-[16px] font-semibold', box === k ? 'border-ink' : 'border-transparent text-ink-muted hover:text-ink')}>{T.box[k]}</button>)}
            </div>
          )}
          {!!rows?.length && (
            <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <Chips<Tab> value={tab} onChange={setTab} items={TABS.filter((k) => received || k !== 'unread').map((k) => ({ key: k, label: k === 'pending' && !received ? T.waiting : T.tabs[k], count: k === 'all' ? undefined : rows.filter((x) => isIn(x, k)).length }))} />
              <label className="flex h-11 items-center gap-2.5 rounded-full bg-surface-hover px-4 focus-within:bg-white focus-within:ring-1 focus-within:ring-ink lg:w-[310px]">
                <Search className="h-4 w-4 shrink-0" /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={T.find} aria-label={T.find} className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink-muted sm:text-[15px]" />
              </label>
            </div>
          )}
          {bad && !rows ? <Empty art="wifi" title={T.failed} action={t('common.retry')} onClick={() => void load(1)} />
            : !rows || !now ? <Skeleton rows={5} height={112} />
              : !rows.length ? (received ? <Empty art="mail" title={T.none} sub={T.noneSub} /> : <Empty art="mail" title={T.none} sub={T.noneMine} action={T.browse} href="/properties" />)
                : !shown.length ? <Empty art="search" title={T.nothing} sub={T.nothingSub} action={T.reset} onClick={() => { setTab('all'); setQ(''); }} /> : (
                  <ul className="divide-y divide-line overflow-hidden rounded-[24px] border border-line">
                    {shown.map((x) => {
                      const who = received ? x.userId : x.agentId;
                      const fresh = received && !x.isRead;
                      return (
                        <li key={x._id}>
                          <Link href={`/dashboard/inquiry/${x._id}`} className="flex gap-4 p-5 transition-colors hover:bg-surface-alt">
                            <Face name={who?.name || W.someone} photo={who?.profilePicture} size={48} />
                            <span className="min-w-0 flex-1">
                              <span className="flex items-baseline justify-between gap-3">
                                <span className={cn('truncate text-[16px]', fresh ? 'font-bold' : 'font-semibold')}>{who?.name || W.someone}</span>
                                <span className="shrink-0 text-[13px] text-ink-muted">{ago(x.createdAt, locale, now)}</span>
                              </span>
                              <span className="block truncate text-[14px] text-ink-muted">{W.type[x.type] ?? W.type.general} · {x.propertyId?.title || W.gone}</span>
                              <span className={cn('mt-1 line-clamp-2 text-[15px] leading-[22px]', fresh && 'font-semibold')}>{!received && x.response ? T.answer.replace('{x}', x.response) : x.message}</span>
                              <span className={cn('mt-2 inline-flex items-center gap-1.5 text-[13px] font-semibold', x.status === 'pending' ? 'text-[#B25E02]' : x.status === 'responded' ? 'text-[#0B7A37]' : 'text-ink-muted')}>
                                {fresh && <span className="mr-1 rounded-full bg-ink px-2 py-0.5 text-[12px] text-white">{T.isNew}</span>}
                                {x.status === 'pending' && !received ? W.waiting : W.status[x.status as InquiryStatus] ?? x.status}
                              </span>
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
          {rows && data && data.page < data.pages && <button type="button" disabled={!!busy} onClick={() => void more()} className={cn(quietBtn, 'mt-6')}>{busy === 'more' && <Loader className="text-current" />}{T.more}</button>}
        </>
      )}
    </DashPage>
  );
}
