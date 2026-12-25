'use client';

// Reservations on your listings. Requests first, then who is here, who comes, who left.
import { Loader } from '@/components/brand/Loader';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search } from '@/components/icons';
import { Empty, LoginFirst, quietBtn, Skeleton, useSignedIn } from '@/components/account/ui';
import { Chips, DashPage } from '@/components/dashboard/DashPage';
import { PersonCard, phoneOf, useNow } from '@/components/dashboard/home/parts';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { hostStage, todayKey, type HostStage } from '@/lib/host-stage';
import { stayRange } from '@/lib/trips';
import { idOf } from '@/lib/viewings';
import { useCurrency } from '@/hooks/useCurrency';

type Tab = 'all' | 'requests' | 'here' | 'coming' | 'past' | 'off';
const TEXT = {
  en: {
    title: 'Reservations', sub: 'Everyone who books your places.', find: 'Search a guest or a listing', none: 'No reservation here', noneSub: 'They will show up here as soon as a guest books.', failed: 'Your reservations could not be loaded', more: 'Show more', paysTotal: 'Guest pays {x}',
    tabs: { all: 'All', requests: 'To answer', here: 'Staying', coming: 'Coming up', past: 'Finished', off: 'Cancelled' } as Record<Tab, string>,
    stage: { needs_reply: 'Waiting for your answer', awaiting_payment: 'Waiting for payment', accepted_unpaid: 'Accepted, waiting for payment', expired: 'Expired', upcoming: 'Confirmed', in_stay: 'Staying now', checkout_due: 'To close' } as Record<HostStage, string>,
    status: { completed: 'Finished', cancelled: 'Cancelled', rejected: 'Declined', no_show: 'Didn’t show up' } as Record<string, string>,
  },
  fr: {
    title: 'Réservations', sub: 'Tous ceux qui réservent chez vous.', find: 'Chercher un voyageur ou une annonce', none: 'Aucune réservation ici', noneSub: 'Elles apparaîtront ici dès qu’un voyageur réserve.', failed: 'Vos réservations n’ont pas pu être chargées', more: 'Voir plus', paysTotal: 'Le voyageur paie {x}',
    tabs: { all: 'Toutes', requests: 'À répondre', here: 'Sur place', coming: 'À venir', past: 'Terminées', off: 'Annulées' } as Record<Tab, string>,
    stage: { needs_reply: 'Attend votre réponse', awaiting_payment: 'Attend le paiement', accepted_unpaid: 'Acceptée, attend le paiement', expired: 'Expirée', upcoming: 'Confirmée', in_stay: 'Sur place', checkout_due: 'À clôturer' } as Record<HostStage, string>,
    status: { completed: 'Terminée', cancelled: 'Annulée', rejected: 'Refusée', no_show: 'Absent' } as Record<string, string>,
  },
};
const tabOf = (s: HostStage | null, status: string): Tab =>
  s === 'needs_reply' ? 'requests' : s === 'in_stay' || s === 'checkout_due' ? 'here' : s === 'expired' ? 'off' : s ? 'coming' : status === 'completed' ? 'past' : 'off';
const plain = (s?: string) => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function HostBookingsPage() {
  const { ready, user } = useSignedIn();
  const { t, lang, locale } = useAppText();
  const T = TEXT[lang];
  const { formatMoney } = useCurrency();
  const now = useNow();
  const uid = user?.id ?? user?._id;
  const [all, setAll] = useState<any[] | null>(null);
  const [page, setPage] = useState({ now: 1, all: 1 });
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>('all');
  const [q, setQ] = useState('');

  const load = useCallback(async (n: number) => {
    setBusy(true); setFailed(false);
    try {
      const r: any = await apiClient.getHostingBookings({ page: n, limit: 100 });
      const l = (r?.bookings ?? []).filter((b: any) => b?._id);
      setAll((p) => (n === 1 ? l : [...(p ?? []), ...l]));
      setPage({ now: n, all: r?.totalPages ?? 1 });
    } catch { setFailed(true); } finally { setBusy(false); }
  }, []);
  useEffect(() => { if (uid) void load(1); }, [uid, load]);

  const rows = useMemo(() => {
    const today = todayKey();
    const order: Tab[] = ['requests', 'here', 'coming', 'past', 'off'];
    return (all ?? []).map((b) => { const stage = hostStage(b, now ?? 0, today); return { b, stage, tab: tabOf(stage, b.status) }; })
      .sort((x, y) => order.indexOf(x.tab) - order.indexOf(y.tab)
        // Next arrivals first, but the latest first once it is over
        || (x.tab === 'past' || x.tab === 'off' ? -1 : 1) * String(x.b.checkIn).localeCompare(String(y.b.checkIn)));
  }, [all, now]);
  const words = plain(q).split(/\s+/).filter(Boolean);
  const shown = rows.filter((r) => (tab === 'all' || r.tab === tab) && words.every((w) => plain(`${r.b.guestId?.name} ${r.b.propertyId?.title}`).includes(w)));
  const nights = (n: number) => (n === 1 ? t('today.night_1') : t('today.night_n', { n }));

  return (
    <DashPage title={T.title} sub={T.sub}>
      {ready && !user ? <LoginFirst art="calendar" title={T.title} sub={T.sub} /> : (
        <>
          <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <Chips<Tab> value={tab} onChange={setTab} items={(Object.keys(T.tabs) as Tab[]).map((k) => ({ key: k, label: T.tabs[k], count: k === 'all' || !all ? undefined : rows.filter((r) => r.tab === k).length }))} />
            <label className="flex h-11 items-center gap-2.5 rounded-full bg-surface-hover px-4 focus-within:bg-white focus-within:ring-1 focus-within:ring-ink lg:w-[290px]">
              <Search className="h-4 w-4 shrink-0" /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={T.find} aria-label={T.find} className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-muted" />
            </label>
          </div>
          {failed && !all ? <Empty art="wifi" title={T.failed} action={t('common.retry')} onClick={() => void load(1)} />
            : !all || !now ? <Skeleton rows={3} height={150} />
              : !shown.length ? <Empty art="calendar" title={T.none} sub={T.noneSub} /> : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {shown.map(({ b, stage, tab: k }) => (
                    <PersonCard key={b._id} href={`/dashboard/host/bookings/${b._id}`} name={b.guestId?.name || t('host_dashboard.guest')} photo={b.guestId?.profilePicture}
                      when={stage ? T.stage[stage] : T.status[b.status] ?? b.status} tone={stage === 'in_stay' || stage === 'upcoming' ? 'good' : stage && stage !== 'expired' ? 'wait' : undefined}
                      title={b.propertyId?.title || t('host_dashboard.your_property')} line={`${stayRange(b.checkIn, b.checkOut, locale)} · ${nights(b.nights)}`}
                      extra={b.priceBreakdown?.totalAmount ? T.paysTotal.replace('{x}', formatMoney(b.priceBreakdown.totalAmount)) : undefined}
                      personId={k === 'past' || k === 'off' ? undefined : idOf(b.guestId) || undefined} listingId={idOf(b.propertyId) || undefined}
                      phone={stage === 'upcoming' || stage === 'in_stay' || stage === 'checkout_due' ? phoneOf(b.guestId?.phoneNumber) : undefined} />
                  ))}
                </div>
              )}
          {page.now < page.all && <button type="button" disabled={busy} onClick={() => void load(page.now + 1)} className={`${quietBtn} mt-6`}>{busy && <Loader className="text-current" />}{T.more}</button>}
        </>
      )}
    </DashPage>
  );
}
