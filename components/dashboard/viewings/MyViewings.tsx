'use client';

// Visits I asked for, as a client: the app's "Your viewings". The host side is the page itself.
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Empty, Skeleton, smallBtn } from '@/components/account/ui';
import { DashPage } from '@/components/dashboard/DashPage';
import { MessageButton, useNow } from '@/components/dashboard/home/parts';
import { useAppText } from '@/lib/app-text';
import { sized } from '@/lib/img';
import { cn } from '@/lib/utils';
import { idOf, isOpen, splitViewings, viewingsApi, viewingWhen } from '@/lib/viewings';
import { CancelSheet } from './sheets';

export function MyViewings() {
  const { t, lang, locale } = useAppText();
  const now = useNow();
  const [all, setAll] = useState<any[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [cancel, setCancel] = useState<any>(null);
  const load = useCallback(() => { setFailed(false); viewingsApi.mine().then(setAll).catch(() => setFailed(true)); }, []);
  useEffect(load, [load]);

  const state = (v: any): [string, string] => {
    if (v.status === 'completed') return [t('viewings.status_done'), 'text-[#0B7A37]'];
    if (v.status === 'no-show') return [t('viewings.status_no_show'), 'text-ink-muted'];
    if (!isOpen(v)) return [v.cancelledBy === 'client' ? t('viewings.status_cancelled_client') : t('viewings.status_cancelled_agent'), 'text-ink-muted'];
    if (!v.confirmedAt) return [t('viewings.status_waiting'), 'text-[#B25E02]'];
    return [v.status === 'rescheduled' ? t('viewings.status_moved') : t('viewings.status_confirmed'), 'text-[#0B7A37]'];
  };
  const g = splitViewings(all ?? [], now ?? 0);
  const row = (v: any, coming: boolean) => {
    const home = v.propertyId && typeof v.propertyId === 'object' ? v.propertyId : null;
    const photo = home?.images?.[0]?.url;
    const [text, color] = state(v);
    const inside = (
      <>
        {photo ? <img src={sized(photo, 320)} alt="" className="h-[92px] w-[92px] shrink-0 rounded-[20px] object-cover" /> : <span className="h-[92px] w-[92px] shrink-0 rounded-[20px] bg-surface-hover" />}
        <span className="min-w-0 flex-1">
          <span className={cn('block text-[14px] font-semibold', color)}>{text}</span>
          <span className="mt-0.5 block text-[17px] font-bold first-letter:uppercase">{viewingWhen(v.date, locale)}</span>
          <span className="mt-0.5 block truncate text-[14px] text-ink-muted">{home?.title ?? t('viewings.listing_fallback')}</span>
          <span className="block text-[14px] text-ink-muted">{v.type === 'virtual' ? t('viewings.type_virtual') : v.type === 'phone-call' ? t('viewings.type_phone_call') : t('viewings.type_in_person')}</span>
        </span>
      </>
    );
    return (
      <li key={v._id} className="rounded-[24px] border border-line p-4">
        {home ? <Link href={`/${lang}/properties/${idOf(home)}`} className="flex items-center gap-4">{inside}</Link> : <div className="flex items-center gap-4">{inside}</div>}
        {coming && (
          <div className="mt-4 flex gap-2">
            {idOf(v.agentId) && <MessageButton to={idOf(v.agentId)} listing={idOf(home) || undefined} className={cn(smallBtn, 'flex-1')}>{t('today.message')}</MessageButton>}
            <button type="button" onClick={() => setCancel(v)} className={cn(smallBtn, 'flex-1')}>{t('viewings.cancel')}</button>
          </div>
        )}
      </li>
    );
  };

  return (
    <DashPage title={t('viewings.mine_title')} narrow>
      {failed && !all ? <Empty art="wifi" title={t('viewings.load_failed')} action={t('viewings.retry')} onClick={load} />
        : !all || !now ? <Skeleton rows={3} height={124} />
          : !all.length ? <Empty art="calendar" title={t('viewings.empty_client')} sub={t('viewings.empty_client_sub')} action={t('nav.explore')} href={`/${lang}/properties?listingType=rent`} />
            : ([[t('viewings.tab_upcoming'), g.upcoming, true], [t('viewings.tab_past'), g.past, false]] as [string, any[], boolean][]).map(([title, rows, coming]) => !!rows.length && (
              <section key={title} className="mb-10"><h2 className="mb-4 text-[20px] font-bold tracking-[-0.02em]">{title}</h2><ul className="grid grid-cols-1 gap-4 md:grid-cols-2">{rows.map((v) => row(v, coming))}</ul></section>
            ))}
      {cancel && <CancelSheet viewing={cancel} onClose={() => setCancel(null)} onDone={load} />}
    </DashPage>
  );
}
