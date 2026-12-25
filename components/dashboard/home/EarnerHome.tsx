'use client';

// Home of hosts, landlords and agents: what needs an answer, who comes and goes, then the
// numbers. The app's Today screen; agents and landlords also get viewings, clients and leases.
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { List, LinkItem, Skeleton } from '@/components/account/ui';
import type { ArtName } from '@/components/brand/Art';
import type { IconName } from '@/components/brand/ArtIcon';
import { useAuth } from '@/contexts/AuthContext';
import { useCurrency } from '@/hooks/useCurrency';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { eventName, hallDate, hallsApi, slotName, type HallBooking } from '@/lib/halls';
import { dayKey, hostStage, todayKey, tomorrowKey } from '@/lib/host-stage';
import { idOf, isOpen, splitViewings, viewingsApi, viewingWhen } from '@/lib/viewings';
import { stayDay, stayRange } from '@/lib/trips';
import { Chips } from '../DashPage';
import { Greeting, PersonCard, phoneOf, Quiet, Section, Tile, Todo, Todos, useNow } from './parts';

type Filter = 'today' | 'staying' | 'upcoming';
const MAX = 6;
const TEXT = {
  en: { inquiries1: '1 inquiry to answer', inquiriesN: '{n} inquiries to answer', viewConfirm1: '1 viewing to confirm', viewConfirmN: '{n} viewings to confirm', viewClose1: '1 past viewing to close', viewCloseN: '{n} past viewings to close', viewCloseSub: 'Did it happen?', leads1: '1 new lead to call', leadsN: '{n} new leads to call', leaseSoon1: '1 lease ends within 60 days', leaseSoonN: '{n} leases end within 60 days', leaseSign1: '1 lease waiting for a signature', leaseSignN: '{n} leases waiting for a signature', viewings: 'Next viewings', all: 'See all', numbers: 'At a glance', activeListings: 'Listings online', activeLeases: 'Active leases', rent: 'Rent per month', newLeads: 'New leads', nextViewings: 'Viewings coming up', quietPro: 'Nothing waiting for you today.', sumViewings1: '1 viewing coming up', sumViewingsN: '{n} viewings coming up' },
  fr: { inquiries1: '1 question sur vos annonces', inquiriesN: '{n} questions sur vos annonces', viewConfirm1: '1 visite à confirmer', viewConfirmN: '{n} visites à confirmer', viewClose1: '1 visite passée à clôturer', viewCloseN: '{n} visites passées à clôturer', viewCloseSub: 'A-t-elle eu lieu ?', leads1: '1 nouveau prospect à appeler', leadsN: '{n} nouveaux prospects à appeler', leaseSoon1: '1 bail se termine d’ici 60 jours', leaseSoonN: '{n} baux se terminent d’ici 60 jours', leaseSign1: '1 bail attend une signature', leaseSignN: '{n} baux attendent une signature', viewings: 'Prochaines visites', all: 'Tout voir', numbers: 'En un coup d’œil', activeListings: 'Annonces en ligne', activeLeases: 'Baux en cours', rent: 'Loyers par mois', newLeads: 'Nouveaux prospects', nextViewings: 'Visites à venir', quietPro: 'Rien ne vous attend aujourd’hui.', sumViewings1: '1 visite à venir', sumViewingsN: '{n} visites à venir' },
};
const list = (r: any, key: string): any[] => { const x = r?.[key] ?? r?.data ?? r; return Array.isArray(x) ? x.filter((b: any) => b?._id) : []; };

export default function EarnerHome({ role }: { role: 'host' | 'landlord' | 'agent' }) {
  const { user } = useAuth() as any;
  const { t, lang, locale } = useAppText();
  const T = TEXT[lang];
  const { formatMoney, currency } = useCurrency();
  const now = useNow();
  const pro = role !== 'host';
  const uid = user?.id ?? user?._id;

  const [bookings, setBookings] = useState<any[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [numbers, setNumbers] = useState<any>(null);
  const [identity, setIdentity] = useState<string | null>(null);
  const [halls, setHalls] = useState<HallBooking[]>([]);
  const [asks, setAsks] = useState(0);
  const [viewings, setViewings] = useState<any[] | null>(null);
  const [leads, setLeads] = useState<any>(null);
  const [leases, setLeases] = useState<any[] | null>(null);
  const [picked, setPicked] = useState<Filter | null>(null);

  // Each part loads on its own: one that fails never hides the others
  const load = useCallback(async () => {
    setFailed(false);
    const from = new Date(Date.now() - 180 * 86_400_000).toISOString().slice(0, 10);
    const get = (url: string) => apiClient.request({ method: 'GET', url }) as Promise<any>;
    const quiet = (p: Promise<any>, use: (r: any) => void) => p.then(use).catch(() => undefined);
    void Promise.all([apiClient.getHostingBookings({ status: 'confirmed', fromDate: from, limit: 100 }), apiClient.getHostingBookings({ status: 'pending', limit: 100 })])
      .then(([a, b]) => setBookings([...list(a, 'bookings'), ...list(b, 'bookings')])).catch(() => setFailed(true));
    void quiet(get('/host-plans/insights'), (r) => setNumbers((r?.data ?? r)?.basic ?? null));
    void quiet(get('/trust/me/identity'), (r) => setIdentity((r?.data ?? r)?.status ?? null));
    void quiet(hallsApi.hosting(), (r) => setHalls(r.filter((b: any) => b?._id)));
    void quiet(apiClient.getInquiryStats(), (r) => setAsks(Number(r?.pending ?? r?.data?.pending) || 0));
    if (!pro) return;
    void quiet(viewingsApi.forMyListings(), setViewings);
    void quiet(apiClient.getLeadStats(), (r) => setLeads(r?.data ?? r));
    void quiet(apiClient.getLandlordLeases(), (r) => setLeases(list(r, 'leases')));
  }, [pro]);
  useEffect(() => { if (uid) void load(); }, [uid, load]);

  const at = now ?? 0;
  const g = useMemo(() => {
    const today = todayKey();
    const r = { requests: [] as any[], close: [] as any[], today: [] as any[], staying: [] as any[], upcoming: [] as any[] };
    for (const b of bookings ?? []) {
      const s = hostStage(b, at, today);
      if (s === 'needs_reply') r.requests.push(b);
      else if (s === 'checkout_due') (dayKey(b.checkOut) === today ? r.today : r.close).push(b);
      else if (s === 'in_stay') (dayKey(b.checkIn) === today ? r.today : r.staying).push(b);
      else if (s && s !== 'expired') r.upcoming.push(b);
    }
    const byIn = (a: any, b: any) => dayKey(a.checkIn).localeCompare(dayKey(b.checkIn));
    r.requests.sort((a, b) => Date.parse(a.expiresAt ?? 0) - Date.parse(b.expiresAt ?? 0));
    r.today.sort((a, b) => Number(dayKey(a.checkOut) === today) - Number(dayKey(b.checkOut) === today) || byIn(a, b));
    r.staying.sort((a, b) => dayKey(a.checkOut).localeCompare(dayKey(b.checkOut)));
    r.upcoming.sort(byIn);
    return r;
  }, [bookings, at]);
  const v = useMemo(() => splitViewings(viewings ?? [], at), [viewings, at]);

  const n = (one: string, many: string, c: number) => (c === 1 ? one : many.replace('{n}', String(c)));
  const filter: Filter = picked ?? (g.today.length ? 'today' : g.staying.length ? 'staying' : g.upcoming.length ? 'upcoming' : 'today');
  const shown = g[filter];
  const next = g.upcoming.find((b) => hostStage(b, at, todayKey()) === 'upcoming');
  const toConfirm = v.upcoming.filter((x) => !x.confirmedAt && Date.parse(x.date) > at);
  const toClose = v.past.filter(isOpen);
  const active = (leases ?? []).filter((l) => l.status === 'active');
  const ending = active.filter((l) => { const d = Date.parse(l.leaseEnd) - at; return d > 0 && d < 60 * 86_400_000; });
  const signing = (leases ?? []).filter((l) => l.status === 'draft' || l.status === 'pending_tenant');
  const hallAsks = halls.filter((b) => b.status === 'requested');
  const events = halls.filter((b) => b.status === 'accepted' && b.date >= todayKey()).sort((a, b) => a.date.localeCompare(b.date));
  const fresh = !!numbers && numbers.listings === 0;
  const showStays = !pro ? !fresh || !!bookings?.length : !!bookings?.length;
  const guestOf = (b: any) => b.guestId?.name || t('host_dashboard.guest');
  const nights = (c: number) => (c === 1 ? t('today.night_1') : t('today.night_n', { n: c }));

  const replyBy = (() => {
    const end = g.requests[0]?.expiresAt;
    if (!end) return null;
    const h = Math.max(1, Math.ceil((Date.parse(end) - at) / 3_600_000));
    return h <= 24 ? t('today.reply_within', { n: h }) : t('today.reply_by', { when: new Date(end).toLocaleString(locale, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) });
  })();

  const when = (b: any): { text: string; tone?: 'good' | 'wait' } => {
    const today = todayKey();
    const s = hostStage(b, at, today);
    const inAt = b.propertyId?.shortTermAmenities?.checkInTime;
    const outAt = b.propertyId?.shortTermAmenities?.checkOutTime;
    if (s === 'accepted_unpaid' || s === 'awaiting_payment') return { text: t('today.waiting_payment'), tone: 'wait' };
    if (dayKey(b.checkOut) === today) return { text: outAt ? t('today.leaves_at', { time: outAt }) : t('today.leaves_today') };
    if (dayKey(b.checkIn) === today) return { text: inAt ? t('today.arrives_at', { time: inAt }) : t('today.arrives_today'), tone: 'good' };
    if (s === 'in_stay') return { text: t('today.stays_until', { date: stayDay(b.checkOut, locale) }), tone: 'good' };
    return { text: dayKey(b.checkIn) === tomorrowKey() ? t('today.arrives_tomorrow') : t('today.arrives_on', { date: stayDay(b.checkIn, locale) }) };
  };

  const summary = (() => {
    if (fresh) return t('today.sum_new');
    if (pro && !g.today.length) return viewings ? (v.upcoming.length ? n(T.sumViewings1, T.sumViewingsN, v.upcoming.length) : T.quietPro) : null;
    if (!bookings) return null;
    const out = g.today.filter((b) => dayKey(b.checkOut) === todayKey()).length;
    const inn = g.today.length - out;
    const parts = [
      inn ? (inn === 1 ? t('today.sum_arrive_1') : t('today.sum_arrive_n', { n: inn })) : '',
      out ? (out === 1 ? t('today.sum_leave_1') : t('today.sum_leave_n', { n: out })) : '',
    ].filter(Boolean);
    if (parts.length) return t('today.sum_today', { what: parts.join(', ') });
    if (g.staying.length) return g.staying.length === 1 ? t('today.sum_stay_1') : t('today.sum_stay_n', { n: g.staying.length });
    return next ? t('today.sum_next', { date: stayDay(next.checkIn, locale) }) : t('today.sum_quiet');
  })();
  const emptyArt: Record<Filter, ArtName> = { today: 'calendar', staying: 'bed', upcoming: 'suitcase' };
  const emptyText = { today: t('today.empty_today'), staying: t('today.empty_staying'), upcoming: t('today.empty_upcoming') }[filter];
  const eventDay = (d: string) => (d === todayKey() ? t('today.event_today') : d === tomorrowKey() ? t('today.event_tomorrow') : hallDate(d, lang));

  const tiles: { art: IconName; label: string; value: string; href?: string }[] = pro
    ? [
      ...(numbers ? [{ art: 'house' as const, label: T.activeListings, value: String(numbers.activeListings), href: '/dashboard/property' }, { art: 'eye' as const, label: `${t('insights.views')} · ${t('insights.last_30')}`, value: Number(numbers.views30).toLocaleString(locale) }] : []),
      ...(role === 'agent' && viewings ? [{ art: 'calendar' as const, label: T.nextViewings, value: String(v.upcoming.length), href: '/dashboard/appointments' }] : []),
      ...(role === 'agent' && leads ? [{ art: 'people' as const, label: T.newLeads, value: String(leads.new ?? 0), href: '/dashboard/leads' }] : []),
      ...(role === 'landlord' && leases ? [{ art: 'key' as const, label: T.activeLeases, value: String(active.length), href: '/dashboard/leases' }, { art: 'coins' as const, label: T.rent, value: formatMoney(active.reduce((s, l) => s + (Number(l.monthlyRent) || 0), 0)) }] : []),
    ]
    : numbers ? [
      { art: 'coins', label: t('insights.earnings'), value: formatMoney(numbers.earnings30), href: '/dashboard/earnings' },
      { art: 'calendar', label: t('insights.bookings'), value: String(numbers.bookings30), href: '/dashboard/host/bookings' },
      { art: 'bed', label: t('insights.occupancy'), value: `${numbers.occupancy30}%` },
      { art: 'eye', label: t('insights.views'), value: Number(numbers.views30).toLocaleString(locale) },
    ] : [];

  return (
    <>
      <Greeting name={user?.name ?? ''} now={now} sub={summary} fresh={fresh} />
      <Todos>
        {failed && <button type="button" onClick={() => void load()} className="rounded-[22px] border border-line p-4 text-left text-[15px] font-semibold hover:bg-surface-alt">{t('today.load_failed')}</button>}
        {!!g.requests.length && <Todo art="bell" urgent title={g.requests.length === 1 ? t('today.request_1') : t('today.request_n', { n: g.requests.length })} sub={replyBy} href={g.requests.length === 1 ? `/dashboard/host/bookings/${g.requests[0]._id}` : '/dashboard/host/bookings'} />}
        {!!hallAsks.length && <Todo art="balloons" title={t('today.hall_request', { count: hallAsks.length })} sub={`${eventDay(hallAsks[0].date)} · ${slotName(hallAsks[0].slot, lang)}`} href={hallAsks.length === 1 ? `/hall-bookings/${hallAsks[0]._id}` : '/hall-bookings'} />}
        {!!toConfirm.length && <Todo art="calendar" urgent title={n(T.viewConfirm1, T.viewConfirmN, toConfirm.length)} sub={viewingWhen(toConfirm[0].date, locale)} href="/dashboard/appointments" />}
        {!!asks && <Todo art="chat" title={n(T.inquiries1, T.inquiriesN, asks)} href="/dashboard/inquiry" />}
        {!!g.close.length && <Todo art="clipboard" title={g.close.length === 1 ? t('today.complete_1') : t('today.complete_n', { n: g.close.length })} sub={t('today.complete_sub')} href={g.close.length === 1 ? `/dashboard/host/bookings/${g.close[0]._id}` : '/dashboard/host/bookings'} />}
        {!!toClose.length && <Todo art="clipboard" title={n(T.viewClose1, T.viewCloseN, toClose.length)} sub={T.viewCloseSub} href="/dashboard/appointments" />}
        {role === 'agent' && !!leads?.new && <Todo art="people" title={n(T.leads1, T.leadsN, leads.new)} href="/dashboard/leads" />}
        {!!signing.length && <Todo art="clipboard" title={n(T.leaseSign1, T.leaseSignN, signing.length)} href={signing.length === 1 ? `/dashboard/leases/${signing[0]._id}` : '/dashboard/leases'} />}
        {!!ending.length && <Todo art="key" title={n(T.leaseSoon1, T.leaseSoonN, ending.length)} href={ending.length === 1 ? `/dashboard/leases/${ending[0]._id}` : '/dashboard/leases'} />}
      </Todos>

      {fresh && (
        <List title={t('today.start_title')} className="mt-10">
          <LinkItem art="house" title={t('today.step_listing')} href="/dashboard/propertyForm" />
          {identity !== 'verified' && <LinkItem art="shield" title={t('today.step_identity')} href="/account/identity" />}
          <LinkItem art="coins" title={t('today.step_paid')} href="/dashboard/earnings" />
        </List>
      )}

      {!fresh && !!tiles.length && (
        <Section title={pro ? T.numbers : t('insights.last_30')} link={t('today.see_insights')} href="/dashboard/analytics">
          <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">{tiles.slice(0, 5).map((x) => <Tile key={x.label} {...x} />)}</div>
          {!pro && <p className="mt-3 text-[13px] leading-5 text-ink-muted">{t('today.share_note')}{currency !== 'XAF' && ` ${t('today.paid_in_xaf')}`}</p>}
        </Section>
      )}

      {pro && !fresh && (
        <Section title={T.viewings} link={T.all} href="/dashboard/appointments">
          {!viewings ? <Skeleton rows={1} height={150} /> : !v.upcoming.length ? <Quiet art="calendar" text={t('viewings.empty_agent_sub')} /> : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {v.upcoming.slice(0, MAX).map((x) => (
                <PersonCard key={x._id} when={viewingWhen(x.date, locale)} name={x.clientName || x.clientId?.name || t('viewings.client_fallback')} title={x.propertyId?.title ?? x.title ?? t('viewings.listing_fallback')}
                  line={x.type === 'virtual' ? t('viewings.type_virtual') : x.type === 'phone-call' ? t('viewings.type_phone_call') : t('viewings.type_in_person')} extra={x.confirmedAt ? t('viewings.status_confirmed') : t('viewings.status_to_confirm')} extraTone={x.confirmedAt ? 'good' : 'wait'}
                  href="/dashboard/appointments" personId={idOf(x.clientId) || undefined} listingId={idOf(x.propertyId) || undefined} phone={phoneOf(x.clientPhone ?? x.clientId?.phoneNumber)} />
              ))}
            </div>
          )}
        </Section>
      )}

      {showStays && (
        <Section title={t('today.reservations')} link={T.all} href="/dashboard/host/bookings">
          <Chips<Filter> value={filter} onChange={setPicked} items={[
            { key: 'today', label: t('today.chip_today'), count: g.today.length }, { key: 'staying', label: t('today.chip_staying'), count: g.staying.length }, { key: 'upcoming', label: t('today.chip_upcoming'), count: g.upcoming.length },
          ]} />
          <div className="mt-4">
            {!bookings && !failed ? <Skeleton rows={2} height={150} /> : !shown.length ? (
              <Quiet art={emptyArt[filter]} text={emptyText}>
                {filter !== 'upcoming' && next && <Link href={`/dashboard/host/bookings/${next._id}`} className="mt-2 text-[14px] font-semibold underline underline-offset-4">{t('today.next_arrival', { name: guestOf(next), date: stayDay(next.checkIn, locale) })}</Link>}
              </Quiet>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {shown.slice(0, MAX).map((b) => {
                  const w = when(b);
                  const paid = ['upcoming', 'in_stay', 'checkout_due'].includes(hostStage(b, at, todayKey()) ?? '');
                  return <PersonCard key={b._id} when={w.text} tone={w.tone} name={guestOf(b)} photo={b.guestId?.profilePicture} title={b.propertyId?.title || t('host_dashboard.your_property')}
                    line={`${stayRange(b.checkIn, b.checkOut, locale)} · ${nights(b.nights)}`} href={`/dashboard/host/bookings/${b._id}`} personId={idOf(b.guestId) || undefined} listingId={idOf(b.propertyId) || undefined}
                    phone={paid ? phoneOf(b.guestId?.phoneNumber) : undefined} />;
                })}
              </div>
            )}
          </div>
        </Section>
      )}

      {!!halls.length && (
        <Section title={t('today.events')} link={t('today.see_halls')} href="/hall-bookings">
          {!events.length ? <Quiet art="balloons" text={t('today.events_empty')} /> : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {events.slice(0, 3).map((b) => {
                const left = (['deposit', 'balance', 'caution'] as const).find((k) => b.price[k] > 0 && !b.payments?.[k]);
                return <PersonCard key={b._id} when={`${eventDay(b.date)} · ${slotName(b.slot, lang)}`} tone={b.date === todayKey() ? 'good' : undefined} name={b.guestId?.name || t('host_dashboard.guest')} photo={b.guestId?.profilePicture}
                  title={b.propertyId?.title || t('host_dashboard.your_property')} line={[t('hall_book.guests_n', { n: b.guests }), b.eventType ? eventName(b.eventType, lang) : ''].filter(Boolean).join(' · ')}
                  extra={left === 'deposit' ? t('today.hall_waiting_deposit') : left === 'balance' ? t('today.hall_waiting_balance') : left ? t('today.hall_waiting_caution') : t('hall_book.all_paid')} extraTone={left ? 'wait' : 'good'}
                  href={`/hall-bookings/${b._id}`} personId={idOf(b.guestId) || undefined} listingId={idOf(b.propertyId) || undefined} />;
              })}
            </div>
          )}
        </Section>
      )}
    </>
  );
}
